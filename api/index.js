module.exports = async (req, res) => {
  try {
    const { handleRequest } = require('../lib/server');
    await handleRequest(req, res);
  } catch (err) {
    console.error('Vercel handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
    }
  }
};
