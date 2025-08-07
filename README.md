# Amazon Product Scraper

A simple web scraper for extracting Amazon product information from the first page of search results.

## Features

- **Backend (Bun + Express)**: API for Amazon scraping
- **Frontend (Vite + Vanilla JS)**: Modern web interface
- **Extracted data**:
  - Product title
  - Rating (stars out of 5)
  - Number of reviews
  - Product image URL

## Requirements

- [Bun](https://bun.sh/) (version 1.0+)
- Node.js (for frontend, version 18+)

## Installation

### 1. Clone and install dependencies

```bash
# Install backend dependencies
bun install

# Navigate to frontend folder and install dependencies
cd frontend
npm install
cd ..
```

### 2. Run the application

#### Backend (API server)
```bash
# Run in development mode
bun run dev

# Or regular start
bun start
```

API will be available at: `http://localhost:3000`

#### Frontend (web interface)
```bash
# In a separate terminal
cd frontend
npm run dev
```

Web interface will be available at: `http://localhost:5173`

### 3. Quick start

To run both simultaneously, use two terminals:

**Terminal 1 (Backend):**
```bash
bun run dev
```

**Terminal 2 (Frontend):**
```bash
cd frontend && npm run dev
```

## API Endpoints

### `GET /api/health`
Check API status

**Response:**
```json
{
  "status": "OK",
  "message": "Amazon Scraper API is running"
}
```

### `GET /api/scrape?keyword=yourKeyword`
Scrape Amazon products by keyword

**Parameters:**
- `keyword` (required) - search query

**Example request:**
```
GET /api/scrape?keyword=laptop
```

**Example response:**
```json
{
  "success": true,
  "keyword": "laptop",
  "totalProducts": 16,
  "products": [
    {
      "id": 1,
      "title": "ASUS VivoBook 15 Thin and Light Laptop",
      "rating": 4.3,
      "reviewCount": 2847,
      "imageUrl": "https://m.media-amazon.com/images/I/..."
    }
  ]
}
```

## Project Structure

```
amazon-scraper/
├── server/
│   ├── index.js          # Main Express server
│   └── scraper.js        # Scraping module
├── frontend/
│   ├── src/
│   │   ├── main.js       # Main frontend logic
│   │   └── style.css     # Application styles
│   ├── public/
│   │   └── vite.svg      # Application icon
│   ├── index.html        # Main HTML page
│   ├── package.json      # Frontend dependencies
│   └── vite.config.js    # Vite configuration
├── package.json          # Backend dependencies
├── .env.example          # Environment variables example
└── README.md            # Documentation
```

## Frontend Features

### Modern Design
- **Responsive interface** for all devices
- **Gradient backgrounds** and smooth animations
- **Product cards** with hover effects
- **Star rating** and number formatting

### UX/UI Capabilities
- **Real-time validation**
- **Loading indicators** with animation
- **Detailed error messages** with recommendations
- **Smooth scrolling** to results
- **Animated appearance** of product cards

### Technical Implementation
- **Vanilla JavaScript** without frameworks
- **Modular architecture** with separation of concerns
- **Retry mechanism** for API requests
- **XSS protection** through HTML escaping
- **DOM element caching** for performance

## Important Notes

### Amazon Limitations
- Amazon actively blocks automated requests
- CAPTCHA and temporary IP blocks are possible
- HTML structure may change
- Recommended to use with caution and not abuse

### Error Handling
- Automatic retries on failed requests (up to 3 attempts)
- Graceful handling of blocks and network errors
- Detailed logging for debugging
- User-friendly messages with recommendations

### Performance
- Request timeout: 30 seconds (frontend), 10 seconds (backend)
- Retry delay: progressive (1s, 2s, 3s)
- Real browser simulation through User-Agent
- Lazy loading of images

## Debugging

### Check API functionality
```bash
# Check health endpoint
curl http://localhost:3000/api/health

# Test scraping request
curl "http://localhost:3000/api/scrape?keyword=laptop"
```

### Common Issues

1. **403/503 errors**: Amazon blocked the request
   - Solution: wait and try again later

2. **Empty product array**: HTML structure changed
   - Solution: check logs, selectors may need updating

3. **CORS errors**: cross-origin request issues
   - Solution: ensure backend is running on port 3000

4. **Timeouts**: slow connection to Amazon
   - Solution: increase timeout in configuration

## Logs

### Backend logs:
- 🔍 Scraping start
- 📋 Search URL
- ✅ Successful operations
- ❌ Errors and retries
- ⏳ Delays between attempts

### Frontend logs:
- 🚀 Application initialization
- 📡 API requests and responses
- ⚠️ Validation errors
- 🔄 Retry attempts

## Security

- No personal data is stored
- Uses only publicly available Amazon data
- XSS protection through HTML escaping
- CORS configured for local development
- Rate limiting through request delays

## License

MIT License - use at your own risk.

## Legal Aspects

This project is created for educational purposes only. Users should:
- Comply with Amazon's Terms of Service
- Not overload Amazon servers with requests
- Use data only for personal/educational purposes
- Take responsibility for scraper usage

## Project Development

### Possible improvements:
- Add pagination for large results
- Cache results in localStorage
- Export results to CSV/JSON
- Filter by rating and review count
- Support other Amazon domains (.co.uk, .de, etc.)
- Docker containerization
- Add tests
