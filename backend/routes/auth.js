const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();

// Simulación de base de datos en memoria
let users = [
  // Usuario de prueba precargado
  {
    id: 1,
    email: 'admin@example.com',
    password: '$2a$10$YourHashedPasswordHere', // Se hashea en el registro
    name: 'Administrador',
    role: 'admin',
    createdAt: new Date('2024-01-01')
  }
];
let nextId = 2;

// POST /api/auth/register - Registro de usuario
router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validación
    if (!email || !password || !name) {
      return res.status(400).json({ 
        error: 'Todos los campos son obligatorios' 
      });
    }

    // Validar formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        error: 'Formato de email inválido' 
      });
    }

    // Validar longitud de contraseña
    if (password.length < 6) {
      return res.status(400).json({ 
        error: 'La contraseña debe tener al menos 6 caracteres' 
      });
    }

    // Verificar si el usuario ya existe
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(400).json({ 
        error: 'El email ya está registrado' 
      });
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // Crear nuevo usuario
    const newUser = {
      id: nextId++,
      email,
      password: hashedPassword,
      name,
      role: 'user',
      createdAt: new Date()
    };

    users.push(newUser);

    // Generar token
    const token = jwt.sign(
      { 
        userId: newUser.id, 
        email: newUser.email,
        role: newUser.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // No enviar la contraseña al cliente
    const { password: _, ...userWithoutPassword } = newUser;

    console.log(`✅ Usuario registrado: ${email}`);

    // --- CAMBIO AQUÍ: Envío de cookie ---
    res.status(201)
      .cookie('token', token, {
        httpOnly: true,    // La cookie no es accesible mediante JavaScript (Previene XSS)
        secure: false,     // Cambiar a true si usas HTTPS (Producción)
        sameSite: 'lax',   // Ayuda a mitigar ataques CSRF
        maxAge: 24 * 60 * 60 * 1000 // Expira en 24 horas
      })
      .json({
        message: 'Usuario registrado exitosamente',
        user: userWithoutPassword
        // Ya no enviamos el token aquí
      });

  } catch (error) {
    console.error('Error en registro:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});


// POST /api/auth/login - Inicio de sesión
// POST /api/auth/login - Inicio de sesión con Cookies
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validación
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email y contraseña son obligatorios' 
      });
    }

    // Buscar usuario
    const user = users.find(u => u.email === email);
    if (!user) {
      return res.status(401).json({ 
        error: 'Credenciales inválidas' 
      });
    }

    // Verificar contraseña
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ 
        error: 'Credenciales inválidas' 
      });
    }

    // Generar token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    // No enviar la contraseña al cliente
    const { password: _, ...userWithoutPassword } = user;

    console.log(`✅ Login exitoso: ${email}`);

    // --- MIGRACIÓN A COOKIES ---
    // En lugar de enviar el token en el cuerpo del JSON, 
    // lo enviamos en una cookie HttpOnly.
    res.cookie('token', token, {
      httpOnly: true,    // Impide que JavaScript acceda a la cookie (Protección XSS)
      secure: false,     // En macOS/Localhost dejar en false. En producción (HTTPS) true.
      sameSite: 'lax',   // Equilibrio entre usabilidad y protección CSRF
      maxAge: 24 * 60 * 60 * 1000 // 24 horas de vida
    }).json({
      message: 'Login exitoso',
      user: userWithoutPassword
      // El campo 'token' ya no se envía aquí
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// GET /api/auth/me - Obtener usuario actual
router.get('/me', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.userId);
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// GET /api/auth/users - Listar usuarios (solo para testing)
router.get('/users', (req, res) => {
  const usersWithoutPasswords = users.map(u => {
    const { password, ...userWithoutPassword } = u;
    return userWithoutPassword;
  });
  res.json(usersWithoutPasswords);
});

// Middleware de autenticación
function authenticateToken(req, res, next) {
  // Ahora extraemos el token de las cookies en lugar del header Authorization
  const token = req.cookies.token; 

  if (!token) {
    return res.status(401).json({ error: 'Sesión no iniciada' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Sesión expirada o inválida' });
    }
    req.user = user;
    next();
  });
}

module.exports = router;
