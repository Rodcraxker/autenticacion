const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser'); // 1. IMPORTAR COOKIE-PARSER
require('dotenv').config();

const authRoutes = require('./routes/auth');

const app = express();

// --- MIDDLEWARES ---

// 2. CONFIGURAR CORS PARA CREDENCIALES
// Es vital para que macOS/Navegador permita guardar la cookie del backend
app.use(cors({
  origin: 'http://localhost:5173', // O la URL donde corra tu frontend (Vite suele ser 5173)
  credentials: true
}));

app.use(cookieParser()); // 3. ACTIVAR EL MIDDLEWARE DE COOKIES
app.use(express.json());

// --- RUTAS ---
app.use('/api/auth', authRoutes);

// Ruta protegida de ejemplo
app.get('/api/protected', authenticateToken, (req, res) => {
  res.json({ 
    message: 'Acceso concedido a contenido protegido',
    user: req.user,
    timestamp: new Date().toISOString()
  });
});

// 4. ACTUALIZAR MIDDLEWARE DE AUTENTICACIÓN PARA COOKIES
function authenticateToken(req, res, next) {
  // Ahora extraemos el token de las cookies
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado o sesión expirada' });
  }

  const jwt = require('jsonwebtoken');
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido o expirado' });
    }
    req.user = user;
    next();
  });
}

// Ruta de bienvenida
app.get('/', (req, res) => {
  res.json({ 
    message: '🔐 API de Autenticación con Cookies',
    endpoints: {
      register: 'POST /api/auth/register',
      login: 'POST /api/auth/login',
      profile: 'GET /api/auth/me (usando cookies)',
      protected: 'GET /api/protected (usando cookies)'
    }
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor ejecutándose en http://localhost:${PORT}`);
});