import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Marco } from './componentes/Marco'
import { Agenda } from './pantallas/Agenda'
import { Acceso } from './pantallas/Acceso'
import { Clientes, EditarCliente, PantallaCliente } from './pantallas/Clientes'
import { Consultas, PantallaConsulta } from './pantallas/Consultas'
import { Documentos } from './pantallas/Documentos'
import { Economia, PantallaMinuta } from './pantallas/Economia'
import { PantallaExpediente } from './pantallas/Expediente'
import { EditarExpediente, Expedientes } from './pantallas/Expedientes'
import { Informe } from './pantallas/Informe'
import { Lectura } from './pantallas/Lectura'
import { Llamada } from './pantallas/Llamada'
import { NoEncontrado } from './pantallas/NoEncontrado'
import { Portada } from './pantallas/Portada'
import { Privacidad } from './pantallas/Privacidad'
import { Radar } from './pantallas/Radar'
import { RequiereSesion } from './sesion'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route index element={<Portada />} />
        <Route path="acceso" element={<Acceso />} />
        <Route path="privacidad" element={<Privacidad />} />
        <Route element={<RequiereSesion />}>
          <Route element={<Marco />}>
            <Route path="radar" element={<Radar />} />
            <Route path="llamada" element={<Llamada />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="consultas" element={<Consultas />} />
            <Route path="consultas/:id" element={<PantallaConsulta />} />
            <Route path="clientes" element={<Clientes />} />
            <Route path="clientes/nuevo" element={<EditarCliente key="nuevo" />} />
            <Route path="clientes/:id" element={<PantallaCliente />} />
            <Route path="clientes/:id/editar" element={<EditarCliente key="editar" />} />
            <Route path="expedientes" element={<Expedientes />} />
            <Route path="expedientes/nuevo" element={<EditarExpediente key="nuevo" />} />
            <Route path="expedientes/:id/editar" element={<EditarExpediente key="editar" />} />
            <Route path="expedientes/:id" element={<PantallaExpediente />} />
            <Route path="expedientes/:id/informe" element={<Informe />} />
            <Route path="expedientes/:id/documentos/:doc" element={<Lectura />} />
            <Route path="economia" element={<Economia />} />
            <Route path="economia/minutas/:id" element={<PantallaMinuta />} />
            <Route path="documentos" element={<Documentos />} />
            <Route path="*" element={<NoEncontrado />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
