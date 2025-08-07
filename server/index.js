import express from 'express';
import cors from 'cors';
import { scrapeAmazonProducts } from './scraper.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Amazon Scraper API is running' });
});

// Main scraping endpoint
app.get('/api/scrape', async (req, res) => {
  try {
    const { keyword } = req.query;

    // Validate keyword parameter
    if (!keyword || typeof keyword !== 'string' || keyword.trim().length === 0) {
      return res.status(400).json({
        error: 'Missing or invalid keyword parameter',
        message: 'Please provide a valid search keyword as query parameter: ?keyword=yourKeyword'
      });
    }
    
    // Perform scraping
    const products = await scrapeAmazonProducts(keyword.trim());
    
    res.json({
      success: true,
      keyword: keyword.trim(),
      totalProducts: products.length,
      products: products
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Scraping failed',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET /api/health',
      'GET /api/scrape?keyword=yourKeyword'
    ]
  });
});

// Error handler
app.use((error, req, res, next) => {
  res.status(500).json({
    error: 'Internal server error',
    message: error.message
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Amazon Scraper API running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔍 Scrape endpoint: http://localhost:${PORT}/api/scrape?keyword=keyboard`);
});
