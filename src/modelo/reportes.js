import pool from "./bdConfig.js";

export class Reportes {

    tramites = async (id) => {
        try {
            const sql = `
                    SELECT
                        t.id as value, 
                        concat(t.codigo, ' - ', CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, ''))) as label,
                        t.id, 
                        t.codigo, 
                        t.numero,
                        t.detalle, 
                        t.otros, 
                        t.costo, 
                        CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, '')) AS cliente_nombre, 
                        t.id_cliente,
                        t.estado, 
                        t.eliminado, 
                        t.fecha_ingreso, 
                        t.fecha_finalizacion,
                        tt.tipo_tramite AS nombre_tipo_tramite,

                        /* Mantenemos los nombres de tu UI, pero con lógica de Ingresos Reales */
                        IFNULL(SUM(DISTINCT i.monto_total), 0) AS total_ingresos, -- Informativo
                        IFNULL(SUM(DISTINCT s.monto_total), 0) AS total_gastos,
                        
                        /* El saldo real: Suma Ingresos - Suma Salidas */
                        (IFNULL(SUM(DISTINCT i.monto_total), 0) - IFNULL(SUM(DISTINCT s.monto_total), 0)) AS saldoDisponible,
                        t.fecha_ingreso, t.fecha_finalizacion

                    FROM tramites t
                    INNER JOIN clientes c ON t.id_cliente = c.id
                    INNER JOIN tipo_tramites tt ON t.id_tipo_tramite = tt.id

                    /* Unimos con ingresos (agrupados previamente por trámite para ligereza) */
                    LEFT JOIN (
                        SELECT id_tramite, SUM(monto) as monto_total 
                        FROM ingresos 
                        GROUP BY id_tramite
                    ) i ON t.id = i.id_tramite

                    /* Unimos con salidas (agrupados para evitar duplicar filas en el JOIN) */
                    LEFT JOIN (
                        SELECT id_tramite, SUM(monto) as monto_total 
                        FROM salidas 
                        WHERE estado = 3 
                        GROUP BY id_tramite
                    ) s ON t.id = s.id_tramite

                    WHERE ${id ? ` t.id = ${pool.escape(id)}` : `1=1`}
                    GROUP BY t.id
                    ORDER BY t.numero DESC`;

            const [rows] = await pool.query(sql);

            // console.log(rows, ' tramites')
            return rows;
        } catch (error) {
            console.error("Error al listar trámites:", error);
            throw error;
        }
    };


    tramitesActivos = async () => {
        try {
            const sql = `
                    SELECT
                        t.id as value, 
                        concat(t.codigo, ' - ', CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, ''))) as label,
                        t.id, 
                        t.codigo, 
                        t.numero,
                        t.detalle, 
                        t.otros, 
                        t.costo, 
                        CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, '')) AS cliente_nombre, 
                        t.id_cliente,
                        t.estado, 
                        t.eliminado, 
                        t.fecha_ingreso, 
                        t.fecha_finalizacion,
                        tt.tipo_tramite AS nombre_tipo_tramite,

                        /* Mantenemos los nombres de tu UI, pero con lógica de Ingresos Reales */
                        IFNULL(SUM(DISTINCT i.monto_total), 0) AS total_ingresos, -- Informativo
                        IFNULL(SUM(DISTINCT s.monto_total), 0) AS total_gastos,
                        
                        /* El saldo real: Suma Ingresos - Suma Salidas */
                        (IFNULL(SUM(DISTINCT i.monto_total), 0) - IFNULL(SUM(DISTINCT s.monto_total), 0)) AS saldoDisponible,
                        t.fecha_ingreso, t.fecha_finalizacion

                    FROM tramites t
                    INNER JOIN clientes c ON t.id_cliente = c.id
                    INNER JOIN tipo_tramites tt ON t.id_tipo_tramite = tt.id

                    /* Unimos con ingresos (agrupados previamente por trámite para ligereza) */
                    LEFT JOIN (
                        SELECT id_tramite, SUM(monto) as monto_total 
                        FROM ingresos 
                        GROUP BY id_tramite
                    ) i ON t.id = i.id_tramite

                    /* Unimos con salidas (agrupados para evitar duplicar filas en el JOIN) */
                    LEFT JOIN (
                        SELECT id_tramite, SUM(monto) as monto_total 
                        FROM salidas 
                        WHERE estado = 3 
                        GROUP BY id_tramite
                    ) s ON t.id = s.id_tramite

                    WHERE  t.estado = 1 and t.eliminado = 1
                    GROUP BY t.id
                    ORDER BY t.numero DESC`;

            const [rows] = await pool.query(sql);

            // console.log(rows, ' tramites')
            return rows;
        } catch (error) {
            console.error("Error al listar trámites:", error);
            throw error;
        }
    };



    ObtenerTramite = async (id) => {
        try {
            const sql = `
      SELECT 
          t.id, 
          t.codigo, t.numero,
          t.fecha_ingreso, 
          t.fecha_finalizacion, 
          t.detalle, 
          t.costo, 
          t.otros, 
          t.estado, 
          t.id_cliente,
          t.id_tipo_tramite,
          CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, '')) AS cliente_nombre,
          tt.tipo_tramite AS nombre_tipo_tramite
      FROM tramites t
      INNER JOIN clientes c ON t.id_cliente = c.id
      INNER JOIN tipo_tramites tt ON t.id_tipo_tramite = tt.id
      WHERE t.id = ?`; // Filtramos por el ID recibido

            const [rows] = await pool.query(sql, [id]);

            // Retornamos solo el objeto encontrado, no la lista completa
            return rows.length > 0 ? rows[0] : null;

        } catch (error) {
            console.error("Error al obtener el trámite por ID:", error);
            throw error;
        }
    };

    /**
   * Listar ingresos vinculados a un trámite específico
   */
    getDataToIngresoPDF = async (idTramite) => {
        try {
            const sql = `
        SELECT 
          i.*, 
          t.codigo AS codigo_tramite, t.numero as numero_tramite,
          CONCAT(u.nombre, ' ', u.ap1) AS usuario_nombre, u.username, u.id as id_usuario   
        FROM ingresos i
        INNER JOIN tramites t ON i.id_tramite = t.id
        LEFT JOIN usuarios u ON i.usuario = u.id
        WHERE i.id_tramite = ?
        ORDER BY i.numero ASC
      `;
            const [rows] = await pool.query(sql, [idTramite]);
            return rows;
        } catch (error) {
            console.error("Error al listar ingresos por trámite:", error);
            throw error;
        }
    };



    // csript para PDF
    getDatatoSalidaPdf = async (id) => {
        try {
            const sql = `
                SELECT s.*, t.codigo AS codigo_tramite, t.numero as numero_tramite, concat(u.nombre ,' ', u.ap1) as usuario_nombre
                FROM salidas s
                INNER JOIN tramites t ON s.id_tramite = t.id
                inner join usuarios u on u.id = s.usuario_solicita_id
                where id_tramite = ${pool.escape(id)} and s.estado = 3
                ORDER BY s.numero ASC
            `;
            const [rows] = await pool.query(sql);

            // console.log(" listar salidas:", rows,  id);

            return rows;
        } catch (error) {
            console.error("Error al listar salidas:", error);
            throw error;
        }
    };


    // Reporte de Salidas entre fechas
    getSalidasExcel = async (desde, hasta, id) => {
        const sql = `
        SELECT s.*, t.codigo AS codigo_tramite, t.numero as numero_tramite, t.detalle as tramite_detalle, 
        CONCAT(u.nombre, ' ', u.ap1) as usuario_nombre,
        CONCAT(c.nombre, ' ', c.ap1) as cliente_nombre
        FROM salidas s
        INNER JOIN tramites t ON s.id_tramite = t.id
        INNER JOIN usuarios u ON u.id = s.usuario_solicita_id
        inner join clientes c on c.id = t.id_cliente
        WHERE ${id ? `s.id_tramite = ${pool.escape(id)} AND` : ''}
        s.estado = 3 
        AND s.fecha_despacho BETWEEN ${pool.escape(desde)} AND ${pool.escape(hasta)} and t.eliminado = 1
        ORDER BY s.numero ASC`;
        const [rows] = await pool.query(sql);
        console.log(sql)
        return rows;
    };

    // Reporte de Ingresos entre fechas
    getIngresosExcel = async (desde, hasta, id) => {
        const sql = `
        SELECT i.*, t.codigo AS codigo_tramite, t.numero as numero_tramite, t.detalle as tramite_detalle,
        CONCAT(u.nombre, ' ', u.ap1) as usuario_nombre,  
        CONCAT(c.nombre, ' ', c.ap1) as cliente_nombre

        FROM ingresos i
        INNER JOIN tramites t ON i.id_tramite = t.id
        LEFT JOIN usuarios u ON i.usuario = u.id
        inner join clientes c on c.id = t.id_cliente

        WHERE ${id ? `i.id_tramite = ${pool.escape(id)} AND ` : ''}

        i.fecha_ingreso BETWEEN ${pool.escape(desde)} AND ${pool.escape(hasta)} and t.eliminado = 1
        ORDER BY i.numero ASC`;
        const [rows] = await pool.query(sql);
        return rows;
    };


    reportaConsolidado = async (desde, hasta, estado) => {
        try {
            const sql = `
            SELECT
                t.id as value, 
                t.codigo as label,
                t.id, 
                t.codigo, t.numero,
                t.detalle, 
                t.costo, 
                CONCAT(c.nombre, ' ', c.ap1, ' ', IFNULL(c.ap2, '')) AS cliente_nombre, 
                t.id_cliente,
                t.estado, 
                t.eliminado, 
                t.fecha_ingreso, 
                t.fecha_finalizacion,
                tt.tipo_tramite AS nombre_tipo_tramite,

                /* Totales filtrados por el rango de fechas proporcionado */
                IFNULL(i.monto_total, 0) AS total_ingresos,
                IFNULL(s.monto_total, 0) AS total_gastos,
                
                /* Saldo calculado sobre el rango filtrado */
                (IFNULL(i.monto_total, 0) - IFNULL(s.monto_total, 0)) AS saldoDisponible

            FROM tramites t
            INNER JOIN clientes c ON t.id_cliente = c.id
            INNER JOIN tipo_tramites tt ON t.id_tipo_tramite = tt.id

            /* Subconsulta de Ingresos con filtro de fecha_ingreso */
            LEFT JOIN (
                SELECT id_tramite, SUM(monto) as monto_total 
                FROM ingresos 
                WHERE 1=1
                ${desde ? ` AND fecha_ingreso >= ${pool.escape(desde)}` : ''}
                ${hasta ? ` AND fecha_ingreso <= ${pool.escape(hasta)}` : ''}
                GROUP BY id_tramite
            ) i ON t.id = i.id_tramite

            /* Subconsulta de Salidas con filtro de fecha_solicitud */
            LEFT JOIN (
                SELECT id_tramite, SUM(monto) as monto_total 
                FROM salidas 
                WHERE estado = 3 
                ${desde ? ` AND fecha_despacho >= ${pool.escape(desde)}` : ''}
                ${hasta ? ` AND fecha_despacho <= ${pool.escape(hasta)}` : ''}
                GROUP BY id_tramite
            ) s ON t.id = s.id_tramite

            WHERE ${estado === 4 ? '' : `t.estado = ${pool.escape(estado)} and `}  t.eliminado = 1
            GROUP BY t.id
            ORDER BY t.created_at DESC`;

            const [rows] = await pool.query(sql);
            // console.log(rows)
            return rows;
        } catch (error) {
            console.error("Error al listar trámites con filtros:", error);
            throw error;
        }
    };

    //  and t.id_moneda = ${pool.escape(moneda)}
    getStatsMensuales = async () => {
        // console.log(moneda, ' moneda actual')
        // const idMoneda = parseInt(moneda) || 1
        const sql = `
                SELECT 
                    months.mes,
                    IFNULL(ing.total_ingresos, 0) as ingresos,
                    IFNULL(gas.total_gastos, 0) as gastos
                FROM (
                    SELECT 1 as mes UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
                    UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 
                    UNION SELECT 9 UNION SELECT 10 UNION SELECT 11 UNION SELECT 12
                ) as months
                LEFT JOIN (
                    /* Subconsulta de Ingresos por Entidad */
                    SELECT 
                        MONTH(i.fecha_ingreso) as mes, 
                        SUM(i.monto) as total_ingresos 
                    FROM ingresos i
                    inner join tramites t on t.id = i.id_tramite
                    WHERE t.eliminado = 1
                    AND YEAR(i.fecha_ingreso) = YEAR(CURDATE())
                    GROUP BY MONTH(i.fecha_ingreso)
                ) as ing ON months.mes = ing.mes
                LEFT JOIN (
                    /* Subconsulta de Gastos por Entidad */
                    SELECT 
                        MONTH(s.fecha_solicitud) as mes, 
                        SUM(s.monto) as total_gastos 
                    FROM salidas s 
                    inner join tramites t on t.id = s.id_tramite 
                    WHERE t.eliminado = 1
                    AND s.estado = 3 
                    AND YEAR(s.fecha_despacho) = YEAR(CURDATE())
                    GROUP BY MONTH(s.fecha_solicitud)
                ) as gas ON months.mes = gas.mes
                ORDER BY months.mes ASC`;

        // Pasamos el id_entidad dos veces (una para cada subconsulta)
        const [rows] = await pool.query(sql);
        // console.log(rows)
        return rows;
    };


    listarCajas = async () => {
        try {
            const sql = `SELECT * FROM tramites where  eliminado = 1`;
            const [rows] = await pool.query(sql);
            return rows;
        } catch (error) {
            console.error("Error al listar tipos auxiliares:", error);
            throw error;
        }
    };

    listarClientes = async () => {
        try {
            const sql = `SELECT * FROM clientes where  estado = 1`;
            const [rows] = await pool.query(sql);
            return rows;
        } catch (error) {
            console.error("Error al listar tipos auxiliares:", error);
            throw error;
        }
    };
    listarUsuarios = async () => {
        try {
            const sql = `SELECT * FROM usuarios where  estado = 1`;
            const [rows] = await pool.query(sql);
            return rows;
        } catch (error) {
            console.error("Error al listar tipos auxiliares:", error);
            throw error;
        }
    };

    listarTiposTramites = async () => {
        try {
            const sql = `SELECT * FROM tipo_tramites where  estado = 1`;
            const [rows] = await pool.query(sql);
            return rows;
        } catch (error) {
            console.error("Error al listar tipos auxiliares:", error);
            throw error;
        }
    };


    // En tu modelo de Estadísticas (Estadisticas.js)
    getHistoricoParaIA = async () => {
        const sql = `
        SELECT 
            MONTH(fecha) as mes, 
            YEAR(fecha) as anio,
            SUM(ingreso) as total_ingresos,
            SUM(egreso) as total_gastos

             FROM (
            SELECT i.fecha_ingreso as fecha, i.monto as ingreso, 0 as egreso FROM ingresos i inner join tramites t on t.id = i.id_tramite where t.eliminado = 1 
            UNION ALL
            SELECT s.fecha_despacho as fecha, 0 as ingreso, s.monto as egreso FROM salidas s inner join tramites t on t.id = s.id_tramite where t.eliminado = 1 and s.estado = 3
        ) as movimientos


        GROUP BY anio, mes
        ORDER BY anio ASC, mes ASC`;

        const [rows] = await pool.query(sql);
        return rows;
    };
}