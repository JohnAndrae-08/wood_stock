import { useAuth } from '../context/AuthContext.jsx';
import { ForbiddenState } from './ui.jsx';

export default function RequirePermission({ permission, children }) {
  const { hasPermission } = useAuth();
  if (permission && !hasPermission(permission)) {
    return <ForbiddenState />;
  }
  return children;
}
