// middlewares/role.middleware.js

/**
 * Middleware de autorización por rol.
 * Uso típico (CommonJS):
 *   const roleMiddleware = require('./role.middleware');
 *   router.use(authMiddleware, roleMiddleware(['admin']));
 *
 * También soporta:
 *   const { roleMiddleware } = require('./role.middleware');
 */
function roleMiddleware(allowedRoles = []) {
  return (req, res, next) => {
    try {
      // Debe existir req.user (colocado por tu authMiddleware)
      if (!req.user) {
        return res.status(401).json({ message: 'No autorizado: usuario no autenticado' });
      }

      // Extrae el rol desde donde lo guardes en tu JWT/DB
      const userRole =
        req.user.role ||
        req.user.rol ||
        req.user?.usuario?.rol ||
        req.user?.usuario?.role ||
        null;

      if (!userRole) {
        return res.status(403).json({ message: 'No se pudo determinar el rol del usuario' });
      }

      // Si no se pasó lista de roles, permite a cualquier autenticado
      if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
        return next();
      }

      // Valida rol
      if (!allowedRoles.includes(userRole)) {
        return res.status(403).json({
          message: 'Acceso denegado: rol insuficiente',
          requiredRoles: allowedRoles,
          userRole
        });
      }

      return next();
    } catch (err) {
      console.error('Error en roleMiddleware:', err);
      return res.status(500).json({ message: 'Error en autorización por rol' });
    }
  };
}

// Export para CommonJS (default y nombrado)
module.exports = roleMiddleware;
module.exports.roleMiddleware = roleMiddleware;
