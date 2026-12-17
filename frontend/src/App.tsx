import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import Admin from './pages/Admin'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import CampaignDetail from './pages/CampaignDetail'
import Campaigns from './pages/Campaigns'
import CharacterDetail from './pages/CharacterDetail'
import CharacterNew from './pages/CharacterNew'
import Characters from './pages/Characters'
import Compendium from './pages/Compendium'
import Dashboard from './pages/Dashboard'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route element={<RequireAuth><Layout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="personajes" element={<Characters />} />
            <Route path="personajes/nuevo" element={<CharacterNew />} />
            <Route path="personajes/:id" element={<CharacterDetail />} />
            <Route path="campanas" element={<Campaigns />} />
            <Route path="campanas/:id" element={<CampaignDetail />} />
            <Route path="compendio" element={<Compendium />} />
            {/* Not "/admin": that path belongs to Django admin (proxied by Vite). */}
            <Route path="administracion" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
