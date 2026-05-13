import pool from '../bdConfig.js';

export class Boleta {
  // Lista todas las boletas del sistema agrupadas
  async listarBoletas() {
    const sql = `
            SELECT 
                s.codigo_boleta as id,
                s.codigo_boleta, s.numero_boleta,
                s.id_tramite,
                s.usuario_solicita_id,
                t.codigo, -- Traemos el código del trámite para identificarlo
                s.estado,
                s.excel_path,
                SUM(s.monto) as monto_total,
                MIN(s.fecha_solicitud) as fecha,
                COUNT(s.id) as total_items,
                GROUP_CONCAT(s.detalle SEPARATOR ' | ') as detalles,
                CONCAT(u.nombre, ' ', u.ap1, ' ', IFNULL(u.ap2, '')) AS solicitado_por -- Opcional: quién la creó
            FROM salidas s
            LEFT JOIN tramites t ON s.id_tramite = t.id
            LEFT JOIN usuarios u ON s.usuario_solicita_id = u.id
            WHERE s.estado != 0
            GROUP BY s.codigo_boleta
            ORDER BY s.numero_boleta DESC`;

    const [rows] = await pool.query(sql);
    return rows;
  }

  async obtenerItemsPorBoleta(codigo_boleta) {
    const sql = `
        SELECT 
          s.id,
          s.numero,
          s.codigo_boleta, s.numero_boleta, 
          s.monto,
          s.detalle,
          s.fecha_solicitud,
          s.estado,
          s.usuario_solicita_id,
          t.costo,
          s.excel_path,
          t.id as value, 
          t.codigo AS codigo_tramite,
          u.id as usuario,
          
          CONCAT(u.nombre, ' ', u.ap1) AS solicitado_por,
          CONCAT(uau.nombre, ' ', uau.ap1) AS autorizado_por,
          CONCAT(us.nombre, ' ', us.ap1) AS despachado_por,
          s.fecha_solicitud, s.fecha_aprobacion, s.fecha_despacho,
         
          CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, '')) AS cliente 

          FROM salidas s
          LEFT JOIN tramites t ON s.id_tramite = t.id
          LEFT JOIN usuarios u ON s.usuario_solicita_id = u.id
          LEFT JOIN usuarios uau ON s.usuario_aprueba_id = uau.id
          LEFT JOIN usuarios us ON s.usuario_despacha_id = us.id
          LEFT JOIN clientes c ON t.id_cliente = c.id

          WHERE s.codigo_boleta = ?
          ORDER BY s.numero ASC`;

    const [rows] = await pool.query(sql, [codigo_boleta]);
    // console.log(rows)
    return rows;
  }

  async crearBoletaMasiva(items, datosServidor) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Generar número de boleta único para el grupo
      const timestamp = Date.now().toString(36).toUpperCase(); // Basado en milisegundos
      const random = Math.random().toString(36).substr(2, 3).toUpperCase();
      const codBoletaUnico = `BOL-${timestamp}-${random}`;

      // 2. Lógica de estado automático por Rol
      // srol 2 (Gerente) o 3 (Cajero) -> Estado 3 (Despachado)
      // srol 4 (Auxiliar) o otros -> Estado 1 (Solicitado)
      let estadoAuto =
        datosServidor.srol === 2 || datosServidor.srol === 3 ? 3 : 1;

      // 3. Obtener último correlativo para la columna 'numero'
      const [maxRes] = await connection.query(
        'SELECT MAX(numero_boleta) as numero_boleta FROM salidas',
      );
      let ultimoNumeroBoleta = maxRes[0].numero_boleta || 0;
      let ultimoNumeroBol = 0;
      ultimoNumeroBoleta === 0
        ? (ultimoNumeroBol = 1)
        : (ultimoNumeroBol = ultimoNumeroBoleta + 1);

      for (const item of items) {
        const [maxRes] = await connection.query(
          'SELECT MAX(numero) as ultimo FROM salidas where id_tramite = ?',
          [item.id_tramite],
        );
        let ultimoNumero = maxRes[0].ultimo || 0;
        ultimoNumero === 0
          ? (ultimoNumero = 1)
          : (ultimoNumero = ultimoNumero + 1);

        const sql = `
              INSERT INTO salidas (
                id, numero, codigo_boleta, numero_boleta, id_tramite, estado, 
                monto, detalle, usuario_solicita_id, fecha_solicitud,
                usuario_aprueba_id, fecha_aprobacion, 
                usuario_despacha_id, fecha_despacho,  created_at
              ) VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? )`;

        // Define los campos de aprobación fuera para mayor claridad
        const esDespachado = estadoAuto === 3;
        const fechaAprobacion = esDespachado ? item.fecha + ' 00:00:00' : null;
        const usuarioAprobador = esDespachado ? datosServidor.usuario : null;

        const values = [
          ultimoNumero,
          codBoletaUnico,
          ultimoNumeroBol,
          item.id_tramite,
          estadoAuto,
          item.monto,
          item.detalle,
          datosServidor.usuario,
          item.fecha + ' ' + (datosServidor.fecha_.split(' ')[1] || '00:00:00'),
          usuarioAprobador, // usuario_aprueba_id
          fechaAprobacion, // fecha_aprobacion
          usuarioAprobador, // usuario_despacha_id
          fechaAprobacion, // fecha_despacho
          datosServidor.fecha_, // updated_at
        ];

        await connection.query(sql, values);
      }

      await connection.commit();
      return {
        ok: true,
        msg: 'Registrada con éxito',
        codigo_boleta: codBoletaUnico,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async actualizarPathArchivo(codigo_boleta, pathArchivo) {
    try {
      const sql = `UPDATE salidas SET excel_path = ? WHERE codigo_boleta = ?`;
      const [result] = await pool.query(sql, [pathArchivo, codigo_boleta]);
      return result.affectedRows > 0;
    } catch (error) {
      console.error('Error al actualizar path excel:', error);
      throw error;
    }
  }
  async actualizarBoletaMasiva(codigo_boleta, items, datosServidor) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Eliminar los items anteriores de esta boleta
      const result = await connection.query(
        'DELETE FROM salidas WHERE codigo_boleta = ? and estado = 1',
        [codigo_boleta],
      );

      if (result && result[0].affectedRows === 0)
        return { ok: false, msg: 'Boleta no disponible para su edicion' };
      // 2. Lógica de estado (mantenemos tu lógica de roles)
      let estadoAuto =
        datosServidor.srol === 2 || datosServidor.srol === 3 ? 3 : 1;

      // 3. Obtener correlativo
      const [maxRes] = await connection.query(
        'SELECT MAX(numero_boleta) as numero_boleta  FROM salidas',
      );
      let ultimoNumeroBoleta = maxRes[0].numero_boleta || 0;
      let ultimoNumeroBol = 0;
      ultimoNumeroBoleta === 0
        ? (ultimoNumeroBol = 1)
        : (ultimoNumeroBol = ultimoNumeroBoleta + 1);

      for (const item of items) {
        const [maxRes] = await connection.query(
          'SELECT MAX(numero) as ultimo FROM salidas where id_tramite = ?',
          [item.id_tramite],
        );
        let ultimoNumero = maxRes[0].ultimo || 0;
        ultimoNumero === 0
          ? (ultimoNumero = 1)
          : (ultimoNumero = ultimoNumero + 1);
        const sql = `
            INSERT INTO salidas (
              id, numero, codigo_boleta, numero_boleta, id_tramite, estado, 
              monto, detalle, usuario_solicita_id, fecha_solicitud,
              usuario_aprueba_id, fecha_aprobacion, 
              usuario_despacha_id, fecha_despacho, updated_at, created_at
            ) VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

        // Define los campos de aprobación fuera para mayor claridad
        const esDespachado = estadoAuto === 3;
        const fechaAprobacion = esDespachado ? item.fecha + ' 00:00:00' : null;
        const usuarioAprobador = esDespachado ? datosServidor.usuario : null;

        const values = [
          ultimoNumero,
          codigo_boleta,
          ultimoNumeroBol,
          item.id_tramite,
          estadoAuto,
          item.monto,
          item.detalle,
          datosServidor.usuario,
          item.fecha + ' ' + (datosServidor.fecha_.split(' ')[1] || '00:00:00'),
          usuarioAprobador, // usuario_aprueba_id
          fechaAprobacion, // fecha_aprobacion
          usuarioAprobador, // usuario_despacha_id
          fechaAprobacion, // fecha_despacho
          datosServidor.fecha_, // updated_at
          datosServidor.fecha_, // created_at
        ];
        await connection.query(sql, values);
      }

      await connection.commit();
      return { ok: true, msg: 'Boleta actualizada correctamente' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Dentro de tu clase Boleta
  eliminarArchivoExcel = async (codigo_boleta) => {
    // 1. Obtenemos el path actual para saber qué archivo borrar
    const sqlSelect = `SELECT excel_path FROM salidas WHERE codigo_boleta = ?`;
    const [rows] = await pool.query(sqlSelect, [codigo_boleta]);

    if (rows.length === 0 || !rows[0].excel_path) return null;

    const pathArchivo = rows[0].excel_path;

    // 2. Limpiamos la base de datos
    const sqlUpdate = `UPDATE salidas SET excel_path = NULL WHERE codigo_boleta = ?`;
    await pool.query(sqlUpdate, [codigo_boleta]);

    return pathArchivo; // Retornamos el path para que el controlador lo borre del disco
  };

  async cambiarEstado(codigo, accion, auditoria, usuario, fecha_, srol) {
    let sql = '';

    let values = [];
    const ahora = fecha_.split(' ')[0] + ' 00:00:00';

    switch (accion) {
      case 'aprobar':
        sql = `UPDATE salidas SET estado = 2, usuario_aprueba_id = ?, fecha_aprobacion = ?, updated_at = ? WHERE codigo_boleta = ? and estado = 1
        ${srol === 2 ? '' : ' and 2=3'}
        `;
        values = [usuario, ahora, ahora, codigo];
        break;
      case 'despachar':
        sql = `UPDATE salidas SET estado = 3, usuario_despacha_id = ?, fecha_despacho = ?, updated_at = ? WHERE codigo_boleta = ? and estado = 2 
        ${srol === 3 ? '' : ' and 2=3'}
        `;
        values = [usuario, ahora, ahora, codigo];
        break;
      case 'aprobardespachar':
        sql = `UPDATE salidas SET estado = 3, usuario_aprueba_id = ?, fecha_aprobacion = ?, usuario_despacha_id = ?, fecha_despacho = ?,  updated_at = ? WHERE codigo_boleta = ? 
        ${srol === 3 ? `` : ` and 2=3`}
        `;
        values = [usuario, ahora, usuario, ahora, ahora, codigo];
        break;
      case 'rechazar':
        sql = `UPDATE salidas SET estado = 4, updated_at = ? WHERE id = ?`;
        values = [ahora, id];
        break;
      case 'edicion':
        sql = `UPDATE salidas SET estado = 1,usuario_aprueba_id = null, fecha_aprobacion = null, usuario_despacha_id = null, fecha_despacho = null  WHERE codigo_boleta = ? 
        ${srol === 2 || srol === 3 ? '' : ' and 2=3'}
        `;
        values = [codigo];
        break;
      case 'eliminar':
        // Solo permite eliminar si está en estado Solicitado (1)
        sql = `DELETE FROM salidas WHERE codigo_boleta = ? AND 
        ${srol === 4 ? `estado = 1 and usuario_solicita_id = ?` : srol < 4 ? `usuario_solicita_id = ?` : ` `} `;
        values = [codigo, usuario];
        break;
    }

    // console.log(sql)
    const [result] = await pool.query(sql, values);
    return result.affectedRows > 0;
  }
}
