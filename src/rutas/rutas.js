import express from 'express';
import pool from '../modelo/bdConfig.js';
import { KEY } from '../config.js';

import jwt from 'jsonwebtoken';

import { getTime } from 'util-tiempo';

// MI PERFIL
// OPERATIVO
import miPerfil from '../controlador/miPerfil.js';

// Admiministrador
import usuario from '../controlador/admin/usuario.js';
import clientes from '../controlador/admin/clientes.js';
import tipoTramite from '../controlador/admin/tipoTramites.js';
import Tramite from '../controlador/admin/Tramites.js';

// MOVIMIENTOS
import salidas from '../controlador/movimientos/Salidas.js';
import Ingresos from '../controlador/movimientos/ingresos.js';
import boleta from '../controlador/movimientos/boleta.js';

import honorarios from '../controlador/movimientos/honorarios.js';

//COMUUN
import comuun from '../controlador/comun.js';

// import { createOrder, recivedWebhook } from "../controlador/controller/payment.controller.js";

const rutas = express();

// +*********************************************************** login ****************************************


rutas.get('/modificar', async (req, res) => {
  try {
    console.log('Haciendo correcciones');
    const [rows] = await pool.query(`SELECT * from tramites`)
const tiposTramite = [
    "DECLARATORIA DE HEREDEROS TRAMITE ADM",
    "DIVORCIO POR MUTUO ACUERDO TRAMITE ADM",
    "ASISTENCIA FAMILIAR",
    "COMPRA VENTA DE INMUEBLE TRAMITE jud",
    "ANTICIPO DE LEGÍTIMA",
    "PODER ESPECIAL Y BASTANTE",
    "RECONOCIMIENTO DE FIRMAS",
    "INSCRIPCIÓN EN DERECHOS REALES",
    "RECTIFICACIÓN DE DATOS TÉCNICOS",
    "PROCESO EJECUTIVO DE COBRO 30%",
  ];

    for (const cliente of rows) {

      let nombreAleatorio = '';
 
      for (let i = 0; i < 10; i++) {
         nombreAleatorio = tiposTramite[Math.floor(Math.random() * tiposTramite.length)];
      }
      await pool.query(' update tramites SET detalle = ?  WHERE id = ?',
        [nombreAleatorio, cliente.id]);
    }

    // Generar los 500 objetos
  }
  catch (error) {
    console.log(error);
    return res.json({ ok: false, sesion: false, msg: 'Error en el servidor' });
  }
}
);




rutas.post('/logout', async (req, res) => {
  //   console.log("¡PETICIÓN RECIBIDA EN LOGOUT!", req.body);
  try {
    const { token } = req.body;
    if (token) {
      const sql = `DELETE FROM sesion WHERE token = ${pool.escape(token)}`;
      await pool.query(sql);
      return res.status(200).json({ ok: true, msg: 'Token eliminado' });
    }
    return res.status(400).json({ ok: false, msg: 'No se encontró token' });
  } catch (error) {
    console.error('Error en logout:', error);
    return res.status(500).json({ ok: false, msg: 'Error interno' });
  }
});


// ruta de autentidicacion
rutas.get('/', async (req, res) => {
  try {
    // console.log(req.query.viva)
    const sql = `SELECT 
          u.id,
          u.celular,
          u.nombre, u.ap1,
          
          UPPER(r.rol) as rol, 
          r.id as idrol, 
          u.username
          from usuarios u 
   
          inner join roles r on u.id_rol = r.id
          where u.username = ${pool.escape(req.query.intel)} and u.password = ${pool.escape(req.query.viva)} and u.estado = true`;
    const [result] = await pool.query(sql);
    // console.log(result, 'iniciio de sesion', req.query.intel, req.query.viva)
    if (result.length === 1) {
      const payload = {
        usuario: result[0].ci,

        name: result[0].nombre,
        servicio: result[0].celular,
        fecha: new Date(),
      };
      const token = jwt.sign(payload, KEY, {
        expiresIn: '3d',
      });

      const idusuario = result[0].id;

      // 1. Obtenemos la fecha real de Bolivia ignorando el reloj del servidor
      const ahoraBolivia = new Date(
        new Date().toLocaleString('en-US', { timeZone: 'America/La_Paz' }),
      );

      // 2. Extraemos los componentes (esto evita que se adelante un día)
      const anio = ahoraBolivia.getFullYear();
      const mes = String(ahoraBolivia.getMonth() + 1).padStart(2, '0');
      const dia = String(ahoraBolivia.getDate()).padStart(2, '0');

      // 3. Formato final para MariaDB (YYYY-MM-DD)
      const fechaFormateada = `${anio}-${mes}-${dia}`;

      // 4. Formato con hora para tu variable req.body.fecha_
      const horaBolivia = getTime({ timezone: 'America/La_Paz' });
      const datos = {
        idusuario,
        usuario: result[0].username,
        titular: result[0].nombre,
        rol: result[0].idrol,
        token,
        fecha: fechaFormateada,
        hora: horaBolivia,
      };

      const [sesion] = await pool.query(`INSERT INTO sesion SET ?`, datos);
      // console.log('dentro del bloque', sesion)

      if (sesion.insertId > 0) {
        pool.query(`update usuarios SET ultimo_acceso= ${pool.escape(fechaFormateada + ' ' + horaBolivia)} where 
        id= ${pool.escape(idusuario)}
        `);
        return res.json({
          id: result[0].id,
          token: token,
          username: result[0].username,
          nombre: result[0].nombre + ' ' + result[0].ap1,
          celular: result[0].celular,
          rol_des: result[0].rol,
          numRol: result[0].idrol,
          ok: true,
          msg: 'Acceso correcto',
        });
      } else {
        return res.json({ msg: 'Intente nuevamente ', ok: false });
      }
    } else {
      return res.json({ msg: 'El usuario no existe !', ok: false });
    }
  } catch (error) {
    console.log(error);
    return res.json({ msg: 'El servidor no responde !', ok: false });
  }
});

//VERIFICACION DE LA SESION QUE ESTA ALMACENADA EN LA BD
const verificacion = express();
verificacion.use((req, res, next) => {
  // console.log(req.body, ' datos verififcacion')
  try {
    // 1. Obtenemos la fecha real de Bolivia ignorando el reloj del servidor
    const ahoraBolivia = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/La_Paz' }),
    );

    // 2. Extraemos los componentes (esto evita que se adelante un día)
    const anio = ahoraBolivia.getFullYear();
    const mes = String(ahoraBolivia.getMonth() + 1).padStart(2, '0');
    const dia = String(ahoraBolivia.getDate()).padStart(2, '0');

    // 3. Formato final para MariaDB (YYYY-MM-DD)
    const fechaFormateada = `${anio}-${mes}-${dia}`;

    // 4. Formato con hora para tu variable req.body.fecha_
    const horaBolivia = getTime({ timezone: 'America/La_Paz' });
    const formatoCompleto = `${fechaFormateada} ${horaBolivia}`;
    // console.log(formato, ' hora peru')
    const bearerHeader = req.headers['authorization'];

    if (typeof bearerHeader !== 'undefined') {
      const bearetoken = bearerHeader.split(' ')[1];

      jwt.verify(bearetoken, KEY, async (errtoken, authData) => {
        if (errtoken) {
          // console.log('error en la verificacion token alterado: ', bearetoken)
          pool.query('delete from sesion where token = ?', [bearetoken]);
          return res.json({
            ok: false,
            sesion: false,
            msg: 'Su token a expirado, cierre sesion y vuelva a iniciar sesion',
          });
        }

        const sql = `SELECT idusuario, usuario, rol,  titular from sesion s 
                  where token  = ${pool.escape(bearetoken)}`;
        const [result] = await pool.query(sql);

        if (result.length > 0) {
          req.body.usuario = await result[0].idusuario;
          req.body.usernameS = await result[0].usuario;
          req.body.srol = await result[0].rol;
          req.body.nombreusuarioS = await result[0].titular;
          req.body.fecha_ = formatoCompleto;
          // console.log(req.body, ' antes de pasar la validación'
          next();
        } else {
          console.log(' respuesta false');
          return res.json({
            ok: false,
            sesion: false,
            msg: 'El Servidor no puede identificar su autencidad, cierre sesion y vuelva a intentar VERIFICACION',
          });
        }
      });
    } else {
      return res.json({
        ok: false,
        sesion: false,
        msg: 'El Servidor no puede interpretar su autenticidad',
      });
    }
  } catch (error) {
    console.log(error);
    return res.json({ ok: false, sesion: false, msg: 'Error en el servidor' });
  }
});

const admin = (req, res, next) => {
  if (parseInt(req.body.srol) === 1) {
    // console.log(req.body.numero, 'numero rol')
    next();
  } else
    return res.json({
      ok: false,
      sesion: false,
      msg: 'El Servidor no puede identificar su autencidad, cierre sesion y vuelva a intentar MIDLEWARE ADMIN',
    });
};

const AdminGerenteCajero = (req, res, next) => {
  if (
    parseInt(req.body.srol) === 2 ||
    parseInt(req.body.srol) === 3 ||
    parseInt(req.body.srol) === 1
  ) {
    // console.log(req.body.numero, 'numero rol')
    next();
  } else
    return res.json({
      ok: false,
      sesion: false,
      msg: 'El Servidor no puede identificar su autencidad, cierre sesion y vuelva a intentar MIDLEWARE ADMIN',
    });
};

// ADMINISTRADOR
rutas.use('/usuarios', verificacion, admin, usuario);
rutas.use('/clientes', verificacion, AdminGerenteCajero, clientes);
rutas.use('/tipo-tramites', verificacion, admin, tipoTramite);
rutas.use('/tramites', verificacion, AdminGerenteCajero, Tramite);

// MOVIMIENTOS
rutas.use('/salidas', verificacion, salidas);
rutas.use('/ingresos', verificacion, Ingresos);
rutas.use('/boletas', verificacion, boleta);

rutas.use('/honorarios', verificacion, AdminGerenteCajero, honorarios);

// comuun
rutas.use('/comuun', verificacion, comuun);

rutas.use('/miPerfil', verificacion, miPerfil);

export default rutas;
