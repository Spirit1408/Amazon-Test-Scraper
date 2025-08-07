import axios from 'axios';
import { JSDOM } from 'jsdom';

/**
 * Configuration for Amazon scraping
 */
const AMAZON_CONFIG = {
  baseUrl: 'https://www.amazon.com',
  searchPath: '/s',
  timeout: 12000,
  maxRetries: 3,
  retryDelay: 5000
};

/**
 * Headers to mimic a real browser and avoid bot detection
 */
const getBrowserHeaders = () => ({
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate, br',
  'DNT': '1',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Cache-Control': 'max-age=0'
});


const buildSearchUrl = (keyword) => {
  const params = new URLSearchParams({
    k: keyword,
    ref: 'sr_pg_1'
  });
  return `${AMAZON_CONFIG.baseUrl}${AMAZON_CONFIG.searchPath}?${params.toString()}`;
};

/**
 * Fetch HTML content from Amazon search page
 * @param {string} url - Amazon search URL
 * @returns {Promise<string>} HTML content
 */
const fetchPageContent = async (url) => {
  let lastError;
  
  for (let attempt = 1; attempt <= AMAZON_CONFIG.maxRetries; attempt++) {
    try {
      const response = await axios.get(url, {
        headers: getBrowserHeaders(),
        timeout: AMAZON_CONFIG.timeout,
        validateStatus: (status) => status < 500
      });

      if (response.status === 503) {
        throw new Error('Amazon is temporarily unavailable (503)');
      }

      if (response.status === 403) {
        throw new Error('Access denied by Amazon (403) - possible bot detection');
      }

      if (response.status >= 400) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return response.data;

    } catch (error) {
      lastError = error;
      
      if (attempt < AMAZON_CONFIG.maxRetries) {
        const delay = AMAZON_CONFIG.retryDelay * attempt;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new Error(`Failed to fetch page after ${AMAZON_CONFIG.maxRetries} attempts. Last error: ${lastError.message}`);
};

/**
 * Extract product data from a single product element
 * @param {Element} productElement - DOM element containing product info
 * @returns {Object|null} Product data or null if extraction failed
 */
const extractProductData = (productElement) => {
  try {
    // Multiple selectors for title (Amazon uses different structures)
    const titleSelectors = [
      'h2 a span',
      'h2 span',
      '[data-cy="title-recipe-title"] span',
      '.s-size-mini .s-link-style a span'
    ];
    
    let title = null;
    for (const selector of titleSelectors) {
      const titleElement = productElement.querySelector(selector);
      if (titleElement && titleElement.textContent.trim()) {
        title = titleElement.textContent.trim();
        break;
      }
    }

    // Extract rating
    const ratingSelectors = [
      '.a-icon-alt',
      '[aria-label*="out of 5 stars"]',
      '.a-star-small .a-icon-alt'
    ];
    
    let rating = null;
    for (const selector of ratingSelectors) {
      const ratingElement = productElement.querySelector(selector);
      if (ratingElement) {
        const ratingText = ratingElement.getAttribute('aria-label') || ratingElement.textContent;
        const ratingMatch = ratingText.match(/(\d+\.?\d*)\s*out of 5/i);
        if (ratingMatch) {
          rating = parseFloat(ratingMatch[1]);
          break;
        }
      }
    }

    // Extract number of reviews
    const reviewSelectors = [
      'a[href*="#customerReviews"] span',
      '.a-size-base',
      '[aria-label*="reviews"]'
    ];
    
    let reviewCount = null;
    for (const selector of reviewSelectors) {
      const reviewElements = productElement.querySelectorAll(selector);
      for (const element of reviewElements) {
        const text = element.textContent.trim();
        const reviewMatch = text.match(/^([\d,]+)$/);
        if (reviewMatch) {
          reviewCount = parseInt(reviewMatch[1].replace(/,/g, ''));
          break;
        }
      }
      if (reviewCount !== null) break;
    }

    // Extract image URL
    const imageSelectors = [
      '.s-image',
      'img[data-image-latency]',
      '.a-dynamic-image'
    ];
    
    let imageUrl = null;
    for (const selector of imageSelectors) {
      const imageElement = productElement.querySelector(selector);
      if (imageElement) {
        imageUrl = imageElement.src || imageElement.getAttribute('data-src');
        if (imageUrl && imageUrl.startsWith('http')) {
          break;
        }
      }
    }

    // Only return product if we have at least a title
    if (!title) {
      return null;
    }

    return {
      title,
      rating,
      reviewCount,
      imageUrl
    };

  } catch (error) {
    return null;
  }
};

/**
 * Parse HTML and extract product listings
 * @param {string} html - HTML content from Amazon search page
 * @returns {Array} Array of product objects
 */
const parseProducts = (html) => {
  try {
    const dom = new JSDOM(html);
    const document = dom.window.document;

    // Check if page was blocked or has CAPTCHA
    if (html.includes('Robot Check') || html.includes('captcha')) {
      throw new Error('Amazon blocked the request - CAPTCHA or robot check detected');
    }

    // Product container selectors (Amazon uses different layouts)
    const containerSelectors = [
      '[data-component-type="s-search-result"]',
      '.s-result-item',
      '[data-asin]:not([data-asin=""])'
    ];

    let productElements = [];
    for (const selector of containerSelectors) {
      productElements = Array.from(document.querySelectorAll(selector));
      if (productElements.length > 0) {
        break;
      }
    }

    if (productElements.length === 0) {
      console.warn('No product elements found. Page structure may have changed.');
      return [];
    }

    // Extract data from each product element
    const products = [];
    for (let i = 0; i < productElements.length; i++) {
      const productData = extractProductData(productElements[i]);
      if (productData) {
        products.push({
          id: i + 1,
          ...productData
        });
      }
    }

    return products;

  } catch (error) {
    throw new Error(`Failed to parse products: ${error.message}`);
  }
};

/**
 * Main function to scrape Amazon products for a given keyword
 * @param {string} keyword - Search keyword
 * @returns {Promise<Array>} Array of product objects
 */
export const scrapeAmazonProducts = async (keyword) => {
  try {
    // Build search URL
    const searchUrl = buildSearchUrl(keyword);
    
    // Fetch page content
    const html = await fetchPageContent(searchUrl);
    
    // Parse products from HTML
    const products = parseProducts(html);
    
    return products;
    
  } catch (error) {
    throw error;
  }
};
