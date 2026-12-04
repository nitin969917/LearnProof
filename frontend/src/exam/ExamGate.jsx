import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { setAuthRedirect } from '../utils/authRedirect';

export default function ExamGate({ children }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading && !user) {
        return <div className="lp-exam-gate">Opening the exam portal...</div>;
    }

    if (!user) {
        setAuthRedirect(location.pathname + location.search);
        return <Navigate to="/" replace />;
    }

    return children;
}
