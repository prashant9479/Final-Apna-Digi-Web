module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    service: 'apna-digi-web',
    timestamp: new Date().toISOString()
  });
};
