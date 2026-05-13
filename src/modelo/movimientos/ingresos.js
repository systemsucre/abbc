import pool from "../bdConfig.js";

export class Ingresos {
  /**
   * Crear un nuevo ingreso vinculado a un trámite
   */
  crear = async (datos) => {
    try {
      // Añadimos id_tramite a la desestructuración
      const { id_tramite, monto, tipo, fecha_ingreso, detalle, usuario, created_at } = datos;

      // 1. Verificamos la existencia y estado del trámite
      let numero = 1; // Valor por defecto
      const [ultRow] = await pool.query(`SELECT MAX(numero) AS maximo FROM ingresos where id_tramite = ${pool.escape(id_tramite)} `);

      // Si hay registros, el resultado no será null. 
      // Sumamos 1 para el siguiente correlativo.
      if (ultRow.length > 0 && ultRow[0].maximo !== null) {
        numero = parseInt(rows[0].maximo) + 1;
      } else {
        numero = 1;
      }

      const sql = `
        INSERT INTO ingresos (id,  id_tramite, numero, monto, tipo, fecha_ingreso, detalle, usuario, created_at, updated_at)
        VALUES (UUID(), ?, ?,?,?, ?, ?, ?, ?, ?)
      `;
      const [result] = await pool.query(sql, [
        id_tramite,
        numero,
        monto,
        tipo,
        fecha_ingreso,
        detalle,
        usuario,
        created_at,
        created_at
      ]);
      return result.affectedRows > 0;
    } catch (error) {
      console.error("Error al crear ingreso:", error);
      throw error;
    }
  };

  /**
   * Listar ingresos vinculados a un trámite específico
   */
  listarPorTramite = async (idTramite) => {

    try {
      const sql = `
        SELECT 
          i.*, 
          t.codigo AS codigo_tramite,  
          CONCAT(u.nombre, ' ', u.ap1) AS usuario_nombre, u.username, u.id as id_usuario,
          concat(c.nombre, ' ', c.ap1,' ', if(c.ap2 is not null, c.ap2, '')) as cliente_nombre
        FROM ingresos i
        INNER JOIN tramites t ON i.id_tramite = t.id
        inner join clientes c on t.id_cliente = c.id
        LEFT JOIN usuarios u ON i.usuario = u.id
         ${idTramite ? `WHERE i.id_tramite = ${pool.escape(idTramite)} ` : ''}
        ORDER BY i.fecha_ingreso DESC
      `;
      const [rows] = await pool.query(sql, [idTramite]);
      // console.log(rows,' ingresoslibres')
      return rows;
    } catch (error) {
      console.error("Error al listar ingresos por trámite:", error);
      throw error;
    }
  };



  /**
   * Listar ingresos vinculados a un trámite específico
   */
  obtener = async (id) => {
    try {
      const sql = `
        SELECT  * FROM ingresos 
        WHERE id = ?
      `;
      const [rows] = await pool.query(sql, [id]);

      // console.log(rows)
      return rows;
    } catch (error) {
      console.error("Error al listar ingresos por trámite:", error);
      throw error;
    }
  };


  /**
   * Actualizar un ingreso (incluyendo posibilidad de reasignar trámite)
   */
  actualizar = async (id, datos) => {
    try {

      const sqlTramite = `select * from tramites where id = ? and eliminado = 1 and estado = 1`;
      const [resultTramite] = await pool.query(sqlTramite, [datos.id_tramite]);
      if (resultTramite.length === 0) {
        return false;
      }


      const { monto, tipo, fecha_ingreso, detalle, updated_at, usuario } = datos;
      const sql = `
        UPDATE ingresos 
        SET  monto = ?, tipo = ? , fecha_ingreso = ?, detalle = ?, usuario=?, updated_at = ?
        WHERE id = ? 
      `;
      // console.log(id, ' id_del modelo')
      const [result] = await pool.query(sql, [monto, tipo, fecha_ingreso, detalle, usuario, updated_at, id]);
      return result.affectedRows > 0;
    } catch (error) {
      console.error("Error al actualizar ingreso:", error);
      throw error;
    }
  };

  /**
   * Eliminar un ingreso
   */
  eliminar = async (id, id_tramite) => {
    try {

      const sqlTramite = `select * from tramites where id = ? and eliminado = 1 and estado = 1`;
      const [resultTramite] = await pool.query(sqlTramite, [id_tramite]);
      if (resultTramite.length === 0) {
        return false;
      }

      const sql = `DELETE FROM ingresos WHERE id = ? `;
      const [result] = await pool.query(sql, [id]);
      return result.affectedRows > 0;
    } catch (error) {
      console.error("Error al eliminar ingreso:", error);
      throw error;
    }
  };
}