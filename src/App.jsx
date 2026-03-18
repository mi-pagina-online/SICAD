import { Routes, Route } from 'react-router-dom';
import './App.css';
import React, { useState, useEffect } from 'react';
import Conversor from './conversor';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [logueado, setLogueado] = useState(false);
  const [rol, setRol] = useState("usuario");
  const [mostrarPassword, setMostrarPassword] = useState(false);

  useEffect(() => {
    const ojo = document.querySelector(".pupila");
    if (!ojo) return;

    const mover = (e) => {
      const x = (e.clientX / window.innerWidth) * 20 - 10;
      const y = (e.clientY / window.innerHeight) * 20 - 10;
      ojo.style.transform = `translate(${x}px, ${y}px)`;
    };

    if (mostrarPassword) {
      window.addEventListener("mousemove", mover);
      // Restablecer la posición cuando se muestra la pupila
      ojo.style.transform = 'translate(0, 0)';
    } else {
      window.removeEventListener("mousemove", mover);
    }

    return () => window.removeEventListener("mousemove", mover);
  }, [mostrarPassword]);

  async function ingresar(e) {
    e.preventDefault();

    try {
      const peticion = await fetch("http://localhost:3000/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario: email,
          clave: password,
          rol
        })
      });

      const data = await peticion.json();

      if (!peticion.ok || !data.ok) {
        alert(data.mensaje || "No autorizado");
        return;
      }

      localStorage.setItem("logueado", "true");

      if (rol === "admin") {
        window.location.href = "../ADMIN/mock_aprendices.html";
      } else {
        window.location.href = "./PAGINAS/mock_actividad.html";
      }

    } catch (error) {
      alert("No se pudo conectar con el servidor");
    }
  }

  useEffect(() => {
    async function validar() {
      try {
        const peticion = await fetch(
          "http://localhost:3000/validar",
          { credentials: "include" }
        );
        if (peticion.ok) setLogueado(true);
      } catch (error) {
        console.error("Error al validar sesión:", error);
      }
    }
    validar();
  }, []);

  if (logueado) return <Conversor />;

  return (
    <>
      {/* Carrusel de imágenes definido en CSS */}
      <div className="background-slideshow">
        <div className="slide"></div>
        <div className="slide"></div>
        <div className="slide"></div>
        <div className="slide"></div>
        <div className="slide"></div>
      </div>
      
      {/* Indicador del carrusel */}
      <div className="slideshow-indicator">
        <div className="dot"></div>
        <div className="dot"></div>
        <div className="dot"></div>
        <div className="dot"></div>
        <div className="dot"></div>
      </div>
      
      <div className="container">
        <div className="login-box">
          <h1>SICAD</h1>

          <form onSubmit={ingresar}>
            <div className="input-group">
              <input
                type="text"
                placeholder="Correo o usuario"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>

            <div className="input-group">
              <div className="password-box">
                <input
                  type={mostrarPassword ? "text" : "password"}
                  placeholder="Contraseña"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <div 
                  className={`ojo ${mostrarPassword ? 'abierto' : 'cerrado'}`} 
                  onClick={() => setMostrarPassword(!mostrarPassword)}
                  title={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  <div className="pupila"></div>
                </div>
              </div>
            </div>

            <div className="input-group">
              <select 
                value={rol} 
                onChange={e => setRol(e.target.value)}
                className="rol-select"
              >
                <option value="usuario">Usuario</option>
                <option value="admin">Administrador</option>
                <option value="admin">Propietario</option>
                <option value="admin">Desarrollador</option>
              </select>
            </div>

            <button type="submit" className="ingresar">Ingresar</button>
          </form>
        </div>
      </div>
    </>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
    </Routes>
  );
}

export default App;