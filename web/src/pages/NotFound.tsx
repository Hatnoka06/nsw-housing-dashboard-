import { Link } from 'react-router';
import { useTitle } from '../hooks/useTitle';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <div className="glass p-6">
      <h1>Page not found</h1>
      <p className="mt-2">That address does not match any page.</p>
      <Link to="/" className="btn btn-primary mt-4">
        Go to the Finder
      </Link>
    </div>
  );
}
