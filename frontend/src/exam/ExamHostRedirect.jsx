import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Only runs on the exam hostnames. learnproofai.com is left alone.
export default function ExamHostRedirect() {
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        const host = window.location.hostname;
        const adminHost = host.startsWith('admin.exam.');
        const examHost = host.startsWith('exam.') && !adminHost;
        if (adminHost && !location.pathname.startsWith('/exam-admin')) {
            navigate('/exam-admin', { replace: true });
        } else if (examHost && !location.pathname.startsWith('/exam')) {
            navigate('/exam', { replace: true });
        }
    }, [location.pathname, navigate]);

    return null;
}
