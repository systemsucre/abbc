import { Router } from "express";
import { TipoTramite } from "../../modelo/admin/tipoTramite.js";
import { check } from "express-validator";
import { validaciones } from "../../validacion/headers.js"; // middleware de validación

import { registrarAuditoria } from '../../modelo/auditoria.js';


const rutas = Router();
const tramites = new TipoTramite();

// --- VALIDACIONES INTERNAS  ---
const validarTramite = [
  check("tipo_tramite")
    .notEmpty().withMessage("El nombre del trámite es obligatorio")
    .isLength({ min: 3 }).withMessage("El nombre es muy corto"),
  check("codigo")
    .notEmpty().withMessage("El nombre del trámite es obligatorio")
    .isLength({ min: 3, max: 5 }).withMessage("El nombre es muy corto 0 muy extendido"),
  (req, res, next) => { validaciones(req, res, next); }
];

// 1. LISTAR TRÁMITES
rutas.post("/listar", async (req, res) => {
  try {
    const resultado = await tramites.listar();
    return res.json({
      data: resultado,
      ok: true
    });
  } catch (error) {
    console.error("Error en ruta listar trámites:", error);
    return res.status(500).json({ ok: false, msg: "Error al obtener trámites" });
  }
});

// 2. CREAR TRAMITE
rutas.post("/crear", validarTramite, async (req, res) => {
  try {
    const { tipo_tramite, codigo, usuario, fecha_, datosAuditoriaExtra } = req.body;

    const datos = {
      tipo_tramite, codigo,
      usuario,
      created_at: fecha_,
      estado: 1 // Activo por defecto
    };

    const resultado = await tramites.insertar(datos);

    if (resultado.existe === 1) {
      return res.json({ ok: false, msg: "Este tipo de trámite ya existe" });
    }
    registrarAuditoria(req, {
      usuario_id: usuario,
      accion: "CREACION",
      tabla: "TipoTramites",
      detalle: { datos },
      datosAuditoriaExtra,
      fecha: fecha_
    });
    return res.json({
      data: resultado,
      ok: true,
      msg: "Trámite registrado correctamente",
    });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: error.sqlMessage || "Error en el servidor" });
  }
});

// 3. EDITAR TRAMITE
rutas.post("/editar", validarTramite, async (req, res) => {
  try {
    const { id, tipo_tramite, codigo, usuario, fecha_, datosAuditoriaExtra } = req.body;

    const datos = {
      id,
      tipo_tramite, codigo,
      usuario,
      updated_at: fecha_
    };

    const resultado = await tramites.actualizar(datos);

    if (resultado.existe === 1)
      return res.json({ ok: false, msg: "Ya existe otro trámite con ese nombre" });

    if (resultado.error === 1)
      return res.json({ ok: false, msg: "No se pudo actualizar el trámite" });
    registrarAuditoria(req, {
      usuario_id: usuario,
      accion: "edicion",
      tabla: "TipoTramites",
      detalle: { datos },
      datosAuditoriaExtra,
      fecha: fecha_
    });
    return res.json({
      data: resultado,
      ok: true,
      msg: "Trámite actualizado correctamente",
    });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: error.sqlMessage });
  }
});

// 4. CAMBIAR ESTADO (ELIMINACIÓN LÓGICA)
rutas.post("/cambiar-estado", async (req, res) => {
  try {
    const { id, estado, usuario, fecha_, datosAuditoriaExtra } = req.body;

    const datos = {
      id,
      estado: (estado == 1) ? 1 : 0,
      usuario,
      updated_at: fecha_
    };

    const resultado = await tramites.eliminarLogico(datos);

    if (resultado) {
      registrarAuditoria(req, {
        usuario_id: usuario,
        accion: "cambio de estado",
        tabla: "TipoTramites",
        detalle: { datos },
        datosAuditoriaExtra,
        fecha: fecha_
      });
      const msg = (estado == 1) ? "Trámite activado" : "Trámite desactivado";
      return res.json({ ok: true, msg });
    } else {
      return res.json({ ok: false, msg: "No se pudo cambiar el estado" });
    }
  } catch (error) {
    return res.status(500).json({ ok: false, msg: error.sqlMessage });
  }
});

export default rutas;