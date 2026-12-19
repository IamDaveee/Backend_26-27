function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            error: "Authentication required."
        });
    }

    next();
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.session.user) {
            return res.status(401).json({
                error: "Authentication required."
            });
        }

        if (!roles.includes(req.session.user.role)) {
            return res.status(403).json({
                error: "You do not have permission to access this resource."
            });
        }

        next();
    };
}

module.exports = {
    requireAuth,
    requireRole
};