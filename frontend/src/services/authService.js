const API_URL = '/api/auth';

export const authService = {
  // Registrar nuevo usuario
  register: async (email, password, name) => {
    const response = await fetch(`${API_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
      // MIGRACIÓN: Permitir que el navegador reciba la cookie
      credentials: 'include' 
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Error al registrar usuario');
    }

    const data = await response.json();
    
    // MIGRACIÓN: Ya NO guardamos el token. El navegador guarda la cookie solo.
    // Solo guardamos datos públicos del usuario si es necesario para la UI.
    localStorage.setItem('user', JSON.stringify(data.user));

    return data;
  },

  // Iniciar sesión
  login: async (email, password) => {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      // MIGRACIÓN: Permitir que el navegador reciba la cookie
      credentials: 'include'
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Error al iniciar sesión');
    }

    const data = await response.json();
    
    // MIGRACIÓN: Token eliminado de aquí. Se maneja vía Cookies.
    localStorage.setItem('user', JSON.stringify(data.user));

    return data;
  },

  // Cerrar sesión
  logout: async () => {
    // MIGRACIÓN: Notificar al servidor para que borre la cookie
    try {
      await fetch(`${API_URL}/logout`, { credentials: 'include' });
    } catch (err) {
      console.error("Error al cerrar sesión en servidor");
    }
    localStorage.removeItem('user');
    window.location.href = '/login';
  },

  // Obtener usuario actual (de la memoria local para la UI)
  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  // MIGRACIÓN: getToken y isAuthenticated ya no son confiables desde JS
  // porque no podemos leer cookies HttpOnly. Usaremos getProfile para verificar.
  isAuthenticated: async () => {
    try {
      const res = await authService.getProfile();
      return !!res;
    } catch {
      return false;
    }
  },

  // Obtener perfil del servidor
  getProfile: async () => {
    const response = await fetch(`${API_URL}/me`, {
      // MIGRACIÓN: Incluimos credenciales para que el navegador envíe la cookie
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('Error al obtener perfil');
    }

    return response.json();
  },

  // Hacer petición autenticada genérica
  fetchWithAuth: async (url, options = {}) => {
    const config = {
      ...options,
      // MIGRACIÓN: Se incluye automáticamente la cookie en la petición
      credentials: 'include',
      headers: {
        ...options.headers,
        'Content-Type': 'application/json'
      }
    };

    const response = await fetch(url, config);
    
    if (response.status === 401) {
      authService.logout();
      throw new Error('Sesión expirada');
    }

    return response;
  }
};