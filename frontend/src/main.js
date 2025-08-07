import './style.css'

/**
 * Configuration for the frontend application
 */
const CONFIG = {
  apiBaseUrl: 'http://localhost:3000/api',
  maxRetries: 3,
  retryDelay: 1000
};

/**
 * DOM elements cache for better performance
 */
const elements = {
  searchForm: null,
  keywordInput: null,
  searchBtn: null,
  btnText: null,
  btnLoading: null,
  statusSection: null,
  statusContent: null,
  resultsSection: null,
  resultsTitle: null,
  resultsStats: null,
  productsGrid: null
};

/**
 * Application state
 */
const state = {
  isLoading: false,
  currentKeyword: '',
  lastResults: null
};

/**
 * Initialize the application
 */
function initApp() {
  // Cache DOM elements
  cacheElements();
  
  // Set up event listeners
  setupEventListeners();
  
  // Focus on search input
  elements.keywordInput.focus();
  
  console.log('🚀 Amazon Scraper Frontend initialized');
}

/**
 * Cache frequently used DOM elements
 */
function cacheElements() {
  elements.searchForm = document.getElementById('search-form');
  elements.keywordInput = document.getElementById('keyword-input');
  elements.searchBtn = document.getElementById('search-btn');
  elements.btnText = elements.searchBtn.querySelector('.btn-text');
  elements.btnLoading = elements.searchBtn.querySelector('.btn-loading');
  elements.statusSection = document.getElementById('status-section');
  elements.statusContent = document.getElementById('status-content');
  elements.resultsSection = document.getElementById('results-section');
  elements.resultsTitle = document.getElementById('results-title');
  elements.resultsStats = document.getElementById('results-stats');
  elements.productsGrid = document.getElementById('products-grid');
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Form submission
  elements.searchForm.addEventListener('submit', handleSearchSubmit);
  
  // Input validation on typing
  elements.keywordInput.addEventListener('input', handleInputChange);
  
  // Enter key handling
  elements.keywordInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !state.isLoading) {
      e.preventDefault();
      handleSearchSubmit(e);
    }
  });
}

/**
 * Handle search form submission
 * @param {Event} event - Form submit event
 */
async function handleSearchSubmit(event) {
  event.preventDefault();
  
  const keyword = elements.keywordInput.value.trim();
  
  // Validate input
  if (!keyword) {
    showStatus('Please enter a keyword to search for products', 'warning');
    elements.keywordInput.focus();
    return;
  }
  
  if (keyword.length < 2) {
    showStatus('The keyword must contain at least 2 characters', 'warning');
    elements.keywordInput.focus();
    return;
  }
  
  // Start search
  await performSearch(keyword);
}

/**
 * Handle input change for real-time validation
 */
function handleInputChange() {
  const keyword = elements.keywordInput.value.trim();
  
  // Clear previous status if input is valid
  if (keyword.length >= 2) {
    hideStatus();
  }
}

/**
 * Perform the search operation
 * @param {string} keyword - Search keyword
 */
async function performSearch(keyword) {
  try {
    // Set loading state
    setLoadingState(true);
    state.currentKeyword = keyword;
    
    showStatus(`Searching for products by keyword "${keyword}"...`, 'info');
    
    // Make API request
    const response = await fetchWithRetry(`${CONFIG.apiBaseUrl}/scrape?keyword=${encodeURIComponent(keyword)}`);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Handle successful response
    if (data.success && data.products) {
      handleSearchSuccess(data);
    } else {
      throw new Error(data.message || 'Unknown error while fetching data');
    }
    
  } catch (error) {
    console.error('Search error:', error);
    handleSearchError(error);
  } finally {
    setLoadingState(false);
  }
}

/**
 * Fetch with retry mechanism
 * @param {string} url - URL to fetch
 * @param {number} retries - Number of retries left
 * @returns {Promise<Response>} Fetch response
 */
async function fetchWithRetry(url, retries = CONFIG.maxRetries) {
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      // Add timeout
      signal: AbortSignal.timeout(30000) // 30 seconds timeout
    });
    
    return response;
    
  } catch (error) {
    console.warn(`Fetch attempt failed: ${error.message}`);
    
    if (retries > 0 && (error.name === 'NetworkError' || error.name === 'TypeError')) {
      console.log(`Retrying... ${retries} attempts left`);
      await new Promise(resolve => setTimeout(resolve, CONFIG.retryDelay));
      return fetchWithRetry(url, retries - 1);
    }
    
    throw error;
  }
}

/**
 * Handle successful search response
 * @param {Object} data - API response data
 */
function handleSearchSuccess(data) {
  state.lastResults = data;
  
  const { keyword, totalProducts, products } = data;
  
  if (products.length === 0) {
    showStatus(`No products found for the keyword "${keyword}". Try a different keyword.`, 'warning');
    hideResults();
    return;
  }
  
  // Show success status
  showStatus(`Found ${totalProducts} product${getPlural(totalProducts, 's', '', 's')} by keyword "${keyword}"`, 'success');
  
  // Display results
  displayResults(data);
}

/**
 * Handle search error
 * @param {Error} error - Error object
 */
function handleSearchError(error) {
  let errorMessage = 'An error occurred while searching for products';
  let suggestions = [];
  
  if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
    errorMessage = 'Unable to connect to the server';
    suggestions = [
      'Check that the backend server is running on port 3000',
      'Make sure you have an internet connection',
      'Try refreshing the page'
    ];
  } else if (error.message.includes('403')) {
    errorMessage = 'Amazon blocked the request';
    suggestions = [
      'Wait a few minutes and try again',
      'Try a different keyword',
      'Amazon may temporarily block automatic requests'
    ];
  } else if (error.message.includes('503')) {
    errorMessage = 'Amazon temporarily unavailable';
    suggestions = [
      'Try later',
      'Amazon services may be temporarily unavailable'
    ];
  } else if (error.message.includes('timeout')) {
    errorMessage = 'Timeout exceeded';
    suggestions = [
      'Try again',
      'Check your internet connection speed'
    ];
  } else if (error.message) {
    errorMessage = error.message;
  }
  
  showStatus(errorMessage, 'error', suggestions);
  hideResults();
}

/**
 * Display search results
 * @param {Object} data - Search results data
 */
function displayResults(data) {
  const { keyword, totalProducts, products } = data;
  
  // Update results header
  elements.resultsTitle.textContent = `Search results: "${keyword}"`;
  elements.resultsStats.textContent = `${totalProducts} product${getPlural(totalProducts, 's', '', 's')}`;
  
  // Clear previous results
  elements.productsGrid.innerHTML = '';
  
  // Create product cards
  products.forEach((product, index) => {
    const productCard = createProductCard(product, index);
    elements.productsGrid.appendChild(productCard);
  });
  
  // Show results section
  elements.resultsSection.style.display = 'block';
  
  // Smooth scroll to results
  setTimeout(() => {
    elements.resultsSection.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'start' 
    });
  }, 300);
}

/**
 * Create a product card element
 * @param {Object} product - Product data
 * @param {number} index - Product index for animation delay
 * @returns {HTMLElement} Product card element
 */
function createProductCard(product, index) {
  const card = document.createElement('div');
  card.className = 'product-card';
  card.style.animationDelay = `${index * 0.1}s`;
  
  const { title, rating, reviewCount, imageUrl } = product;
  
  // Create image element
  const imageHtml = imageUrl  
    ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" class="product-image" loading="lazy" onerror="this.style.display='none'">`
    : '<div class="product-image" style="display: flex; align-items: center; justify-content: center; color: var(--gray-500); font-size: var(--font-size-sm);">Image not available</div>';
  
  // Create rating stars
  const starsHtml = rating ? generateStars(rating) : '';
  
  // Create rating section
  const ratingHtml = rating 
    ? `<div class="product-rating">
         <span class="rating-stars">${starsHtml}</span>
         <span class="rating-value">${rating}</span>
       </div>`
    : '<div class="product-rating"><span class="no-data">No rating</span></div>';
  
  // Create reviews section
  const reviewsHtml = reviewCount 
    ? `<div class="product-reviews">${formatNumber(reviewCount)} review${getPlural(reviewCount, 's', '', 's')}</div>`
    : '<div class="product-reviews"><span class="no-data">No reviews</span></div>';
  
  card.innerHTML = `
    ${imageHtml}
    <div class="product-content">
      <h3 class="product-title">${escapeHtml(title)}</h3>
      <div class="product-meta">
        ${ratingHtml}
        ${reviewsHtml}
      </div>
    </div>
  `;
  
  return card;
}

/**
 * Generate star rating HTML
 * @param {number} rating - Rating value (0-5)
 * @returns {string} HTML string with stars
 */
function generateStars(rating) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
  
  let stars = '';
  
  // Full stars
  for (let i = 0; i < fullStars; i++) {
    stars += '★';
  }
  
  // Half star
  if (hasHalfStar) {
    stars += '☆';
  }
  
  // Empty stars
  for (let i = 0; i < emptyStars; i++) {
    stars += '☆';
  }
  
  return stars;
}

/**
 * Show status message
 * @param {string} message - Status message
 * @param {string} type - Status type (info, success, error, warning)
 * @param {Array<string>} suggestions - Optional suggestions array
 */
function showStatus(message, type = 'info', suggestions = []) {
  let className = 'status-card';
  let icon = '';
  
  switch (type) {
    case 'success':
      className += ' status-success';
      icon = '✅';
      break;
    case 'error':
      className += ' status-error';
      icon = '❌';
      break;
    case 'warning':
      className += ' status-warning';
      icon = '⚠️';
      break;
    default:
      icon = 'ℹ️';
  }
  
  let suggestionsHtml = '';
  if (suggestions.length > 0) {
    suggestionsHtml = `
      <div style="margin-top: var(--spacing-md);">
        <strong>Suggestions:</strong>
        <ul style="margin-top: var(--spacing-sm); padding-left: var(--spacing-lg);">
          ${suggestions.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  elements.statusContent.innerHTML = `
    <div class="${className}">
      ${icon} ${escapeHtml(message)}
      ${suggestionsHtml}
    </div>
  `;
  
  elements.statusSection.style.display = 'block';
}

/**
 * Hide status section
 */
function hideStatus() {
  elements.statusSection.style.display = 'none';
}

/**
 * Hide results section
 */
function hideResults() {
  elements.resultsSection.style.display = 'none';
}

/**
 * Set loading state
 * @param {boolean} loading - Loading state
 */
function setLoadingState(loading) {
  state.isLoading = loading;
  
  elements.searchBtn.disabled = loading;
  elements.keywordInput.disabled = loading;
  
  if (loading) {
    elements.btnText.style.display = 'none';
    elements.btnLoading.style.display = 'inline-flex';
  } else {
    elements.btnText.style.display = 'inline';
    elements.btnLoading.style.display = 'none';
  }
}

/**
 * Get plural form for Russian language
 * @param {number} count - Number to check
 * @param {string} many - Form for many (5+ items)
 * @param {string} one - Form for one item
 * @param {string} few - Form for few items (2-4)
 * @returns {string} Appropriate plural form
 */
function getPlural(count, many, one, few) {
  if (count % 10 === 1 && count % 100 !== 11) {
    return one;
  } else if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) {
    return few;
  } else {
    return many;
  }
}

/**
 * Format number with thousands separator
 * @param {number} num - Number to format
 * @returns {string} Formatted number
 */
function formatNumber(num) {
  return num.toLocaleString('en-US');
}

/**
 * Escape HTML to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize the application when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
