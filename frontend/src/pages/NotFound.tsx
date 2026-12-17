import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui'

export default function NotFound() {
  return <EmptyState title="Página no encontrada" action={<Link to="/" className="btn-primary">Volver al inicio</Link>}>Ese camino no aparece en ningún mapa.</EmptyState>
}
