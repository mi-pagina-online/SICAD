  const express = require('express');
  const app = express();
  const port = 3000;

  const mysql = require('mysql2/promise');
  const cors = require('cors');
  const session = require('express-session');

  app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
  }));

  app.use(express.json());

  app.use(session({
    secret: 'asdafghjajnalkam6179811',
    resave: false,
    saveUninitialized: true
  }));

  /* ==========================
    CONEXIÓN BD
  ========================== */
  const connection = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'login'
  });

  /* ==========================
    TEST SERVIDOR
  ========================== */
  app.get('/', (req, res) => {
    res.send('Servidor activo');
  });

  /* ==========================
    LOGIN
  ========================== */
  app.post("/login", async (req, res) => {
    try {
      const { usuario, clave, rol } = req.body;

      if (!usuario || !clave || !rol) {
        return res.status(400).json({ ok: false, mensaje: "Datos incompletos" });
      }

      let tabla = "";

      if (rol === "usuario") tabla = "usuarios";
      else if (rol === "admin") tabla = "administradores";
      else return res.status(400).json({ ok: false, mensaje: "Rol inválido" });

      const [rows] = await connection.execute(
        `SELECT * FROM ${tabla} WHERE usuario = ?`,
        [usuario]
      );

      // No existe
      if (rows.length === 0) {
        return res.status(401).json({
          ok: false,
          mensaje: "El usuario NO está registrado en la base de datos"
        });
      }

      const user = rows[0];

      // Comparar clave (si estuviera en HASH se usa bcrypt)
      if (user.clave !== clave) {
        return res.status(401).json({ ok: false, mensaje: "Contraseña incorrecta" });
      }

      // Guardar sesión
      req.session.usuario = user.usuario;
      req.session.rol = rol;

      res.json({
        ok: true,
        mensaje: "Login correcto",
        rol
      });

    } catch (error) {
      console.log("Error login:", error);
      res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
  });



  /* ==========================
    REGISTRAR APRENDIZ
  ========================== */
  app.post('/registrar-aprendiz', async (req, res) => {
    try {
      const {
        nombre,
        apellido,
        correo,
        ficha,
        telefono,
        tipoDoc,
        numeroDoc,
        serial,
        modelo,
        programa
      } = req.body;

      await connection.query(`
        INSERT INTO aprendices
  (nombre, apellido, correo, ficha, telefono, tipo_documento, numero_documento, serial_computador, modelo_computador, programa_formacion)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        nombre,
        apellido,
        correo,
        ficha,
        telefono,
        tipoDoc,
        numeroDoc,
        serial,
        modelo,
        programa
      ]);

      res.json({ mensaje: 'Aprendiz registrado correctamente' });

    } catch (error) {
      console.error(error);
      res.status(500).json({ mensaje: 'Error al registrar aprendiz' });
    }
  });

  /* ==========================
    LISTAR APRENDICES
  ========================== */
  app.get('/aprendices', async (req, res) => {
    const [rows] = await connection.query('SELECT * FROM aprendices');
    res.json(rows);
  });

  /* ==========================
    BUSCAR APRENDIZ (FORM)
  ========================== */
  app.post('/buscar-aprendiz', async (req, res) => {
    const { ficha, tipo_documento, documento } = req.body;

    const [rows] = await connection.query(
      `SELECT id FROM aprendices
      WHERE ficha = ?
      AND tipo_documento = ?
      AND numero_documento = ?`,
      [ficha.trim(), tipo_documento.trim(), documento.trim()]
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'No encontrado' });
    }

    res.json({ id: rows[0].id });
  });

  /* ==========================
    OBTENER APRENDIZ POR ID
  ========================== */
  app.get('/aprendiz/:id', async (req, res) => {
    try {
      const { id } = req.params;

      const [rows] = await connection.query(
        'SELECT * FROM aprendices WHERE id = ?',
        [id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'No encontrado' });
      }

      res.json(rows[0]);

    } catch (error) {
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });

  /* ==========================
    ACTUALIZAR APRENDIZ
  ========================== */
  app.put('/actualizar-aprendiz/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const {
        nombre,
        apellido,
        correo,
        ficha,
        telefono,
        tipoDoc,
        numeroDoc,
        serial,
        modelo,
        programa
      } = req.body;

      await connection.query(`
        UPDATE aprendices SET
          nombre = ?,
          apellido = ?,
          correo = ?,
          ficha = ?,
          telefono = ?,
          tipo_documento = ?,
          numero_documento = ?,
          serial_computador = ?,
          modelo_computador = ?,
          programa_formacion = ?
        WHERE id = ?
      `, [
        nombre,
        apellido,
        correo,
        ficha,
        telefono,
        tipoDoc,
        numeroDoc,
        serial,
        modelo,
        programa,
        id
      ]);

      res.json({ mensaje: 'Aprendiz actualizado correctamente' });

    } catch (error) {
      console.error(error);
      res.status(500).json({ mensaje: 'Error al actualizar aprendiz' });
    }
  });

  /* ==========================
    BUSCAR POR QR (SERIAL)
  ========================== */
  app.get('/buscar-por-qr/:serial', async (req, res) => {
    const { serial } = req.params;

    const [rows] = await connection.query(
      `SELECT id AS aprendiz_id
      FROM aprendices
      WHERE TRIM(serial_computador) = TRIM(?)`,
      [serial]
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'No encontrado' });
    }

    res.json(rows[0]);
  });

  /* ==========================
    REGISTRAR INGRESO
  ========================== */
  app.post('/ingreso', async (req, res) => {
  const { aprendiz_id, serial } = req.body;

  try {

    // 🔎 Verificar si ya tiene ingreso activo
    const [rows] = await connection.query(`
      SELECT id FROM actividad
      WHERE aprendiz_id = ?
      AND salida IS NULL
      LIMIT 1
    `, [aprendiz_id]);

    if (rows.length > 0) {
      return res.status(400).json({
        mensaje: 'Ya existe un ingreso activo. Debe registrar salida primero.'
      });
    }

    // ✅ Registrar nuevo ingreso
    await connection.query(`
      INSERT INTO actividad (aprendiz_id, serial_computador, ingreso)
      VALUES (?, ?, NOW())
    `, [aprendiz_id, serial]);

    res.json({ mensaje: 'Ingreso registrado correctamente' });

  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error al registrar ingreso' });
  }
});

  /* ==========================
    REGISTRAR SALIDA
  ========================== */
  app.post('/salida', async (req, res) => {
    const { aprendiz_id } = req.body;

    const [rows] = await connection.query(`
      SELECT id FROM actividad
      WHERE aprendiz_id = ?
      AND salida IS NULL
      ORDER BY ingreso DESC
      LIMIT 1
    `, [aprendiz_id]);

    if (rows.length === 0) {
      return res.status(400).json({ mensaje: 'No hay ingreso activo' });
    }

    await connection.query(`
      UPDATE actividad
      SET salida = NOW()
      WHERE id = ?
    `, [rows[0].id]);

    res.json({ mensaje: 'Salida registrada' });
  });

  // DETALLE COMPLETO + ÚLTIMA ACTIVIDAD
  app.get('/detalle-ingreso-salida/:id', async (req, res) => {
    try {
      const { id } = req.params;

      const [rows] = await connection.query(`
        SELECT 
          a.nombre AS nombre,
          a.apellido AS apellido,
          a.ficha AS ficha,
          a.telefono AS telefono,
          a.tipo_documento AS tipo_documento,
          a.numero_documento AS numero_documento,
          a.serial_computador AS serial_computador,
          act.ingreso AS ingreso,
          act.salida AS salida
        FROM aprendices a
        LEFT JOIN actividad act
          ON a.id = act.aprendiz_id
        WHERE a.id = ?
        ORDER BY act.ingreso DESC
        LIMIT 1
      `, [id]);

      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'Aprendiz no encontrado' });
      }

      res.json(rows[0]);

    } catch (error) {
      console.error(error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });


  /* ==========================
    ULTIMAS 15 ACTIVIDADES
  ========================== */
  app.get('/ultimas-actividades', async (req, res) => {
    try {
      const [rows] = await connection.query(`
        SELECT 
          a.nombre,
          a.apellido,
          a.modelo_computador,
          act.ingreso,
          act.salida,
          DATE(act.ingreso) AS fecha
        FROM actividad act
        INNER JOIN aprendices a
          ON act.aprendiz_id = a.id
        ORDER BY act.ingreso DESC
        LIMIT 15
      `);

      res.json(rows);

    } catch (error) {
      console.error(error);
      res.status(500).json({ mensaje: 'Error al obtener actividades' });
    }
  });


  /* ==========================
    INICIAR SERVIDOR
  ========================== */
  app.listen(port, () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
  });

  // OBTENER ÚLTIMA ACTIVIDAD DEL APRENDIZ
  app.get('/estado-actividad/:aprendiz_id', async (req, res) => {
    const { aprendiz_id } = req.params;

    const [rows] = await connection.query(`
      SELECT ingreso, salida
      FROM actividad
      WHERE aprendiz_id = ?
      ORDER BY ingreso DESC
      LIMIT 1
    `, [aprendiz_id]);

    if (rows.length === 0) {
      return res.json({ ingreso: null, salida: null });
    }

    res.json(rows[0]);
  });

  // DATOS COMPLETOS DEL APRENDIZ
  app.get('/aprendiz-completo/:id', async (req, res) => {
    const { id } = req.params;

    const [rows] = await connection.query(`
      SELECT 
        nombre,
        apellido,
        ficha,
        telefono,
        tipo_documento,
        numero_documento,
        serial_computador
      FROM aprendices
      WHERE id = ?
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Aprendiz no encontrado' });
    }

    res.json(rows[0]);
  });

  app.get('/logout', (req, res) => {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.json({ mensaje: 'Sesión cerrada' });
    });
  });

  const ExcelJS = require("exceljs");

  /* ==========================
    DESCARGAR EXCEL
  ========================== */
  app.get('/descargar-excel', async (req, res) => {
    const { tipo, fecha } = req.query;

    let query = `
      SELECT 
        a.nombre,
        a.apellido,
        a.ficha,
        a.tipo_documento,
        a.numero_documento,
        a.serial_computador,
        a.modelo_computador,
        act.ingreso,
        act.salida
      FROM actividad act
      INNER JOIN aprendices a 
        ON act.aprendiz_id = a.id
    `;

    if (tipo === "mes") {
      query += ` WHERE DATE_FORMAT(act.ingreso,'%Y-%m') = ?`;
    } else {
      query += ` WHERE DATE(act.ingreso) = ?`;
    }

    const [rows] = await connection.query(query, [fecha]);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Reporte");

    sheet.columns = [
      { header: "Fecha", key: "fecha" },
      { header: "Ingreso", key: "ingreso" },
      { header: "Salida", key: "salida" },
      { header: "Tipo Doc", key: "tipo_documento" },
      { header: "Documento", key: "numero_documento" },
      { header: "Nombre", key: "nombre" },
      { header: "Apellido", key: "apellido" },
      { header: "Ficha", key: "ficha" },
      { header: "Serial", key: "serial" },
      { header: "Modelo", key: "modelo" }
    ];

    rows.forEach(r => {
      sheet.addRow({
        fecha: new Date(r.ingreso).toLocaleDateString("es-CO"),
        ingreso: new Date(r.ingreso).toLocaleString("es-CO"),
        salida: r.salida ? new Date(r.salida).toLocaleString("es-CO") : "——",
        tipo_documento: r.tipo_documento,
        numero_documento: r.numero_documento,
        nombre: r.nombre,
        apellido: r.apellido,
        ficha: r.ficha,
        serial: r.serial_computador,
        modelo: r.modelo_computador
      });
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=reporte_sena.xlsx"
    );

    await workbook.xlsx.write(res);
    res.end();
  });


  /* ==========================
    REGISTRAR ADMINISTRADOR
  ========================== */
  app.post("/registrar-admin", async (req, res) => {
    const {
      nombre,
      apellido,
      usuario,    // número documento
      correo,
      telefono,
      clave
    } = req.body;

    try {
      // Validar datos obligatorios
      if(!nombre || !apellido || !usuario || !clave){
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
      }

      // Verificar si ya existe administrador con ese documento
      const [existe] = await connection.query(
        "SELECT id FROM administradores WHERE usuario = ?",
        [usuario]
      );

      if(existe.length > 0){
        return res.status(409).json({
          mensaje: "Este administrador ya está registrado en el sistema"
        });
      }

      // Insertar administrador
      const sql = `
        INSERT INTO administradores
        (nombre, apellido, usuario, correo, telefono, clave)
        VALUES (?, ?, ?, ?, ?, ?)
      `;

      await connection.execute(sql, [
        nombre,
        apellido,
        usuario,
        correo || null,
        telefono || null,
        clave
      ]);

      res.json({ mensaje: "Administrador registrado exitosamente" });

    } catch (error) {
      console.log("Error al registrar administrador:", error);
      res.status(500).json({ mensaje: "Error del servidor" });
    }
  });



  /* ==========================
    REGISTRAR GUARDIA (USUARIOS)
  ========================== */
  app.post("/registrar-guardia", async (req, res) => {
    const {
      nombre,
      apellido,
      usuario,      // tipo documento (CC / CE / PAS)
      numeroDoc,    // número de documento
      correo,
      telefono,
      clave
    } = req.body;

    try {
      // Validar obligatorios
      if(!nombre || !apellido || !usuario || !numeroDoc || !clave){
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
      }

      // Verificar si ya existe
      const [existe] = await connection.query(
        "SELECT id FROM usuarios WHERE usuario = ?",
        [numeroDoc]
      );

      if(existe.length > 0){
        return res.status(409).json({ mensaje: "Este guardia ya está registrado" });
      }

      // Insertar guardia
      const sql = `
        INSERT INTO usuarios
        (nombre, apellido, tipoDoc, usuario, correo, telefono, clave)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      await connection.execute(sql, [
        nombre,
        apellido,
        usuario,      // CC / CE / PAS
        numeroDoc,    // número doc
        correo || null,
        telefono || null,
        clave
      ]);

      res.json({ mensaje: "Guardia registrado exitosamente" });

    } catch (error) {
      console.log("Error al registrar guardia:", error);
      res.status(500).json({ mensaje: "Error del servidor" });
    }
  });


  // ==========================
  // BUSCAR GUARDIA
  // ==========================

  app.post('/buscar-guardia', async (req, res) => {
    try {
      const { tipoDoc, documento } = req.body;

      if(!tipoDoc || !documento){
        return res.status(400).json({ mensaje: "Datos incompletos" });
      }

      const [rows] = await connection.query(`
        SELECT id, nombre, apellido 
        FROM usuarios
        WHERE tipoDoc = ?
        AND usuario = ?
      `, [tipoDoc.trim(), documento.trim()]); // 👈 usuario = numero documento

      if(rows.length === 0){
        return res.status(404).json({ mensaje: "Guardia no encontrado" });
      }

      res.json(rows[0]);

    } catch (error) {
      console.log("Error al buscar guardia:", error);
      res.status(500).json({ mensaje: "Error del servidor" });
    }
  });


  // ==========================
  // OBTENER GUARDIA POR ID
  // ==========================
  app.get('/guardia/:id', async (req, res) => {
    try {
      const { id } = req.params;

      const [rows] = await connection.query(
        `SELECT 
          id,
          nombre,
          apellido,
          tipoDoc,
          usuario,
          correo,
          telefono
        FROM usuarios
        WHERE id = ?`,
        [id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'Guardia no encontrado' });
      }

      res.json(rows[0]);

    } catch (error) {
      console.error('Error al obtener guardia:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });


  // ==========================
  // ACTUALIZAR GUARDIA
  // ==========================
  app.put('/actualizar-guardia/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const {
        nombre,
        apellido,
        tipoDoc,
        usuario,
        correo,
        telefono
      } = req.body;

      // Validación mínima
      if (!nombre || !apellido || !tipoDoc || !usuario) {
        return res.status(400).json({ mensaje: 'Datos incompletos' });
      }

      const [result] = await connection.query(
        `UPDATE usuarios SET
          nombre = ?,
          apellido = ?,
          tipoDoc = ?,
          usuario = ?,
          correo = ?,
          telefono = ?
        WHERE id = ?`,
        [
          nombre,
          apellido,
          tipoDoc,
          usuario,
          correo || null,
          telefono || null,
          id
        ]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ mensaje: 'Guardia no encontrado' });
      }

      res.json({ mensaje: 'Guardia actualizado correctamente' });

    } catch (error) {
      console.error('Error al actualizar guardia:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });

  app.use((req, res, next) => {
    const rutasProtegidas = [
      '/guardia',
      '/actualizar-guardia',
      '/eliminar-guardia',
      '/buscar-guardia',
      '/buscar-admin',
      '/actualizar-admin'
    ];

    const requiereProteccion = rutasProtegidas.some(ruta =>
      req.path.startsWith(ruta)
    );

    if (requiereProteccion) {
      if (!req.session.usuario) {
        return res.status(401).json({ mensaje: 'No autorizado' });
      }

      // 🔐 Solo admin puede eliminar
      if (req.path.startsWith('/eliminar-guardia') && req.session.rol !== 'admin') {
        return res.status(403).json({ mensaje: 'Solo administrador puede eliminar' });
      }
    }

    next();
  });


  // ==========================
  // BUSCAR ADMINISTRADOR
  // ==========================
  app.post('/buscar-admin', async (req, res) => {
    try {
      const { tipoDoc, documento } = req.body;

      if (!tipoDoc || !documento) {
        return res.status(400).json({ mensaje: 'Datos incompletos' });
      }

      const [rows] = await connection.query(
        `SELECT id, nombre, apellido
        FROM administradores
        WHERE tipoDoc = ?
        AND usuario = ?`,
        [tipoDoc.trim(), documento.trim()]
      );

      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'Administrador no encontrado' });
      }

      res.json(rows[0]);

    } catch (error) {
      console.error('Error buscar admin:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });


  // ==========================
  // OBTENER ADMINISTRADOR POR ID
  // ==========================
  app.get('/admin/:id', async (req, res) => {
    try {
      const { id } = req.params;

      const [rows] = await connection.query(
        `SELECT 
          id,
          nombre,
          apellido,
          tipoDoc,
          usuario,
          correo,
          telefono
        FROM administradores
        WHERE id = ?`,
        [id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ mensaje: 'Administrador no encontrado' });
      }

      res.json(rows[0]);

    } catch (error) {
      console.error('Error obtener admin:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });


  // ==========================
  // ACTUALIZAR ADMINISTRADOR
  // ==========================
  app.put('/actualizar-admin/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const {
        nombre,
        apellido,
        tipoDoc,
        usuario,
        correo,
        telefono
      } = req.body;

      if (!nombre || !apellido || !tipoDoc || !usuario) {
        return res.status(400).json({ mensaje: 'Datos incompletos' });
      }

      const [result] = await connection.query(
        `UPDATE administradores SET
          nombre = ?,
          apellido = ?,
          tipoDoc = ?,
          usuario = ?,
          correo = ?,
          telefono = ?
        WHERE id = ?`,
        [
          nombre,
          apellido,
          tipoDoc,
          usuario,
          correo || null,
          telefono || null,
          id
        ]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ mensaje: 'Administrador no encontrado' });
      }

      res.json({ mensaje: 'Administrador actualizado correctamente' });

    } catch (error) {
      console.error('Error actualizar admin:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });

  // ==========================
  // ELIMINAR GUARDIA
  // ==========================
  app.delete('/eliminar-guardia/:id', async (req, res) => {
    try {

      console.log("ID recibido para eliminar:", req.params.id);
      console.log("Sesión actual:", req.session);


      const { id } = req.params;

      const [result] = await connection.query(
        'DELETE FROM usuarios WHERE id = ?',
        [id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ mensaje: 'Guardia no encontrado' });
      }

      res.json({ mensaje: 'Guardia eliminado correctamente' });

    } catch (error) {
      console.error('Error al eliminar guardia:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });


  // ==========================
  // ELIMINAR ADMINISTRADOR
  // ==========================
  app.delete('/eliminar-admin/:id', async (req, res) => {
    try {

      const { id } = req.params;

      const [result] = await connection.query(
        'DELETE FROM administradores WHERE id = ?', // ✅ CORRECTO
        [id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ mensaje: 'Administrador no encontrado' });
      }

      res.json({ mensaje: 'Administrador eliminado correctamente' });

    } catch (error) {
      console.error('Error al eliminar administrador:', error);
      res.status(500).json({ mensaje: 'Error del servidor' });
    }
  });