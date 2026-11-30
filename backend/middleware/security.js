// Small, dependency-free security helpers (headers + rate limiting)
const securityHeaders = (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    if (process.env.NODE_ENV === "production") {
        res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    }
    next();
};

const rateLimit = ({ windowMs, max, message = "Too many requests. Please try again later." }) => {
    const hits = new Map();
    setInterval(() => {
        const now = Date.now();
        for (const [key, value] of hits) if (value.reset < now) hits.delete(key);
    }, windowMs).unref();
    return (req, res, next) => {
        const now = Date.now();
        let entry = hits.get(req.ip);
        if (!entry || entry.reset < now) {
            entry = { count: 0, reset: now + windowMs };
            hits.set(req.ip, entry);
        }
        entry.count++;
        if (entry.count > max) {
            res.setHeader("Retry-After", Math.ceil((entry.reset - now) / 1000));
            return res.status(429).json({ message });
        }
        next();
    };
};

module.exports = { securityHeaders, rateLimit };
