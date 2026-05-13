import { Router } from "express";
// import * as ss from 'simple-statistics';
import { Reportes } from "../modelo/reportes.js";

const rutas = Router();

const reportes = new Reportes();

/**
 * 2. LISTAR TRÁMITES (Para el combobox/selección)
 */
rutas.post("/listar-tramites", async (req, res) => {
  // console.log('usuaio erlinda')
  try {
    const resultado = await reportes.tramites(req.body.id);
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/listar-tramites-activos", async (req, res) => {
  // console.log('usuaio erlinda')
  try {
    const resultado = await reportes.tramitesActivos();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

/**
 * 2. LISTAR TRÁMITES (Para el combobox/selección)
 */
rutas.post("/obtener-tramite", async (req, res) => {
  try {
    const resultado = await reportes.ObtenerTramite(req.body.id);
    // console.log(resultado, req.body.id)
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/ingresos", async (req, res) => {
  try {
    const resultado = await reportes.getDataToIngresoPDF(req.body.id);
    // console.log(resultado, req.body.id)
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/salidas", async (req, res) => {
  try {
    const resultado = await reportes.getDatatoSalidaPdf(req.body.id);
    // console.log(resultado, req.body.id)
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});



rutas.post("/ingresos-excel", async (req, res) => {
  try {
    const { id, desde, hasta, srol } = req.body
    // console.log(srol)
    if (srol === 4) return res.json({ msg: 'Error', ok: false });
    const resultado = await reportes.getIngresosExcel(desde, hasta, id);
    // console.log(resultado, req.body.id)
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/salidas-excel", async (req, res) => {
  try {
    const { id, desde, hasta } = req.body

    // console.log(desde, hasta)

    const resultado = await reportes.getSalidasExcel(desde, hasta, id);
    // console.log(resultado, req.body.id)
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

/**
 * 2. LISTAR TRÁMITES (Para el combobox/selección)
 */
rutas.post("/reporte-consolidado", async (req, res) => {
  // console.log('usuaio erlinda')
  try {
    const { desde, hasta, estado } = req.body

    const resultado = await reportes.reportaConsolidado(desde, hasta, estado);
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/stats-mensuales", async (req, res) => {
  // console.log('usuaio erlinda', )
  try {

    const resultado = await reportes.getStatsMensuales();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    // console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/listar-cajas", async (req, res) => {
  // console.log('usuaio erlinda')
  try {

    const resultado = await reportes.listarCajas();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/listar-clientes", async (req, res) => {
  // console.log('usuaio erlinda')
  try {

    const resultado = await reportes.listarClientes();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});

rutas.post("/listar-usuarios", async (req, res) => {
  // console.log('usuaio erlinda')
  try {

    const resultado = await reportes.listarUsuarios();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});
rutas.post("/listar-tipos-tramites", async (req, res) => {
  // console.log('usuaio erlinda')
  try {

    const resultado = await reportes.listarTiposTramites();
    return res.json({ data: resultado, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al listar trámites" });
  }
});




rutas.post("/historico-ia", async (req, res) => {
  // console.log('usuaio erlinda')
  try {
    const historico = await reportes.getHistoricoParaIA();
    // const resultado = await predecirFuturoFinanciero()
    // console.log(resultado, ' resultado Ia')
    return res.json({ data: historico, ok: true });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ ok: false, msg: "Error al procesar datos" });
  }
});


export default rutas;