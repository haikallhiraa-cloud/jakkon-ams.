import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Assets from './pages/Assets'
import AssetDetail from './pages/AssetDetail'
import Categories from './pages/Categories'
import Locations from './pages/Locations'
import Movements from './pages/Movements'
import Scan from './pages/Scan'
import Labels from './pages/Labels'
import Maintenance from './pages/Maintenance'
import Reports from './pages/Reports'
import Users from './pages/Users'
import ImportAssets from './pages/ImportAssets'
export default function App() {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <div className="p-10 text-mute">Memuat...</div>
  if (!session) return <Login />
  if (!profile) return (
    <div className="min-h-screen grid place-items-center p-6"><div className="card max-w-md text-center">
      <h1 className="font-bold text-lg mb-2">Akun belum aktif</h1>
      <p className="text-mute mb-4">Akun Anda belum terdaftar atau dinonaktifkan. Hubungi administrator JAKKON.</p>
      <button className="btn2" onClick={signOut}>Keluar</button></div></div>)
  return (
    <Routes><Route element={<Layout />}>
      <Route index element={<Dashboard />} /><Route path="assets" element={<Assets />} /><Route path="assets/:id" element={<AssetDetail />} /><Route path="categories" element={<Categories />} /><Route path="locations" element={<Locations />} /><Route path="movements" element={<Movements />} /><Route path="scan" element={<Scan />} /><Route path="labels" element={<Labels />} /><Route path="maintenance" element={<Maintenance />} /><Route path="reports" element={<Reports />} /><Route path="users" element={<Users />} /><Route path="import" element={<ImportAssets />} />
      <Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>)
}
