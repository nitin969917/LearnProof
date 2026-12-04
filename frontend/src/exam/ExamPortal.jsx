import { Navigate, Route, Routes } from 'react-router-dom';
import ExamGate from './ExamGate';
import ExamHome from './ExamHome';
import ExamRunner from './ExamRunner';
import ExamResult from './ExamResult';
import ExamProgress from './ExamProgress';
import ExamMistakes from './ExamMistakes';
import './exam.css';

export default function ExamPortal() {
    return (
        <ExamGate>
            <div className="lp-exam">
                <Routes>
                    <Route index element={<ExamHome />} />
                    <Route path="attempt/:attemptId" element={<ExamRunner />} />
                    <Route path="result/:attemptId" element={<ExamResult />} />
                    <Route path="progress" element={<ExamProgress />} />
                    <Route path="mistakes" element={<ExamMistakes />} />
                    <Route path="*" element={<Navigate to="/exam" replace />} />
                </Routes>
            </div>
        </ExamGate>
    );
}
