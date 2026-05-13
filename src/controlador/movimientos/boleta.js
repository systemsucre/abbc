import { Router } from "express";
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { Boleta } from "../../modelo/movimientos/boleta.js";
import { registrarAuditoria } from '../../modelo/auditoria.js';

const rutas = Router();
const objBoleta = new Boleta();

rutas.post("/listar", async (req, res) => {
    try {
        const resultado = await objBoleta.listarBoletas();
        return res.json({ data: resultado, ok: true });
    } catch (error) {
        console.log(error)
        return res.status(500).json({ ok: false, msg: "Error al listar boletas" });
    }
});


rutas.post("/detalles", async (req, res) => {
    try {
        const resultado = await objBoleta.obtenerItemsPorBoleta(req.body.codigo_boleta);
        return res.json({ data: resultado, ok: true });
    } catch (error) {
        console.log(error)
        return res.status(500).json({ ok: false, msg: "Error al listar boletas" });
    }
});


// 1. Configuración simplificada
const storageExcel = multer.diskStorage({
    destination: (req, file, cb) => {
        const fecha = new Date();
        const anio = fecha.getFullYear().toString();
        const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
        const dir = path.join('storage', 'boletas', anio, mes);

        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        // Usamos un nombre temporal aleatorio para evitar el undefined
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const uploadExcel = multer({ storage: storageExcel });

// 2. La Ruta con el renombrado manual
rutas.post("/subir-excel-boleta", uploadExcel.single('archivoExcel'), async (req, res) => {
    try {
        const { codigo_boleta, nombreArchivo } = req.body;
        const archivo = req.file;
        console.log(req.body, ' datos del body')

        if (!archivo || !nombreArchivo) {
            return res.status(400).json({ ok: false, msg: "Faltan datos o archivo" });
        }

        // Definimos las rutas físicas
        const rutaAntigua = archivo.path;
        const rutaNueva = path.join(archivo.destination, nombreArchivo);

        // Renombramos el archivo físicamente ahora que tenemos el nombreArchivo del body
        fs.renameSync(rutaAntigua, rutaNueva);

        // Calculamos el path relativo para la DB (Año/Mes/Nombre)
        const fecha = new Date();
        const anio = fecha.getFullYear().toString();
        const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
        const pathDB = path.join(anio, mes, nombreArchivo);

        // Actualizamos en la base de datos
        await objBoleta.actualizarPathArchivo(codigo_boleta, pathDB); 

        res.json({ ok: true, msg: "Archivo vinculado correctamente a la Boleta " + codigo_boleta, path: pathDB });

    } catch (error) {
        console.error("Error en subida:", error);
        // Limpieza si algo falla
        if (req.file) fs.unlinkSync(req.file.path);
        res.status(500).json({ ok: false, msg: "Error al procesar el archivo" });
    }
});


rutas.post("/eliminar-excel-boleta", async (req, res) => {
    try {
        const { codigo_boleta, datosAuditoriaExtra } = req.body;

        if (!codigo_boleta) {
            return res.status(400).json({ ok: false, msg: "Código de boleta requerido" });
        }

        // Llamamos al modelo para limpiar la DB y obtener la ruta del archivo
        const pathRelativo = await objBoleta.eliminarArchivoExcel(codigo_boleta);

        if (!pathRelativo) {
            return res.status(404).json({ ok: false, msg: "No se encontró un archivo vinculado a esta boleta" });
        }
        registrarAuditoria(req, {
            usuario_id: req.body.usuario,
            accion: "ELIMINACION DE LA BOLETA EN LA BASE DE DATOS - CODIGO :  " + codigo_boleta,
            tabla: "salidas",
            detalle: req.body,
            datosAuditoriaExtra,
            fecha: req.body.fecha_
        });
        // Construimos la ruta absoluta hacia el archivo
        // Importante: 'storage/boletas' debe coincidir con tu carpeta base
        const rutaAbsoluta = path.join(process.cwd(), 'storage', 'boletas', pathRelativo);

        // Borramos el archivo físico
        if (fs.existsSync(rutaAbsoluta)) {
            fs.unlinkSync(rutaAbsoluta);
            return res.json({ ok: true, msg: "Archivo y registro eliminados correctamente" });
        } else {
            // Si el registro existía pero el archivo no (por alguna migración fallida o borrado manual)
            return res.json({ ok: true, msg: "Registro limpiado, pero el archivo físico no existía" });
        }

    } catch (error) {
        console.error("Error al eliminar archivo:", error);
        res.status(500).json({ ok: false, msg: "Error interno al eliminar el archivo" });
    }
});

rutas.post("/crear-masivo", async (req, res) => {
    try {
        // El front debe enviar datosAuditoriaExtra: { usuarioId: 1, srol: 2 }
        const { items, datosAuditoriaExtra, usuario, srol, fecha_ } = req.body;

        if (!datosAuditoriaExtra || !srol) {
            return res.status(400).json({ ok: false, msg: "Faltan datos de rol del usuario" });
        }

        const resultado = await objBoleta.crearBoletaMasiva(items, { usuario, srol, fecha_ });

        if (resultado.ok) {
            registrarAuditoria(req, {
                usuario_id: usuario,
                accion: "CREACION DE BOLETA - " + resultado.codigo_boleta,
                tabla: "salidas",
                detalle: { items },
                datosAuditoriaExtra,
                fecha: fecha_
            });
            return res.json({ msg: 'BOLETA: ' + resultado.codigo_boleta + ' ' + resultado.msg, boleta: resultado.codigo_boleta, ok: true });
        } else return res.json({ msg: 'error en la transaccion', ok: false });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ ok: false, msg: "Error en el servidor" });
    }
});

rutas.post("/actualizar-masivo/", async (req, res) => {
    try {
        const { codigo_boleta, items, usuario, srol, fecha_, datosAuditoriaExtra } = req.body;
        if (!items || items.length === 0) {
            return res.status(400).json({ ok: false, msg: "La lista de ítems está vacía" });
        }

        const resultado = await objBoleta.actualizarBoletaMasiva(codigo_boleta, items, { usuario, srol, fecha_ });
        if (resultado.ok) {
            registrarAuditoria(req, {
                usuario_id: usuario,
                accion: "MODIFICACION DE BOLETA - " + codigo_boleta,
                tabla: "salidas",
                detalle: { items },
                datosAuditoriaExtra,
                fecha: fecha_
            });
            return res.json({ ok: true, msg: resultado.msg });
        } else return res.json({ msg: 'error en la transaccion', ok: false });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ ok: false, msg: "Error al actualizar la boleta" });
    }
});

const gestionarEstado = (accion) => async (req, res) => {
    try {
        // console.log(req.body)
        const { codigo, datosAuditoriaExtra, usuario, fecha_, srol } = req.body;
        const resultado = await objBoleta.cambiarEstado(codigo, accion, datosAuditoriaExtra, usuario, fecha_, srol);
        if (resultado) {
            registrarAuditoria(req, {
                usuario_id: usuario,
                accion: accion + " - " + codigo,
                tabla: "salidas",
                detalle: { codigo, },
                datosAuditoriaExtra,
                fecha: fecha_
            });
            return res.json({ ok: true, msg: 'Transaccion realizada correctamente' });
        } else return res.json({ msg: 'error en la transaccion', ok: false });
    } catch (error) {
        console.log(error)
        return res.status(500).json({ ok: false, msg: `Error al ${accion}` });
    }
};

rutas.post("/aprobar", gestionarEstado('aprobar'));
rutas.post("/aprobar-despachar", gestionarEstado('aprobardespachar'));
rutas.post("/rechazar", gestionarEstado('rechazar'));
rutas.post("/despachar", gestionarEstado('despachar'));
rutas.post("/eliminar", gestionarEstado('eliminar'));
rutas.post("/edicion", gestionarEstado('edicion'));

export default rutas;