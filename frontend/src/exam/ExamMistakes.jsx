import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QuizMathText from '../components/Common/QuizMathText';
import { examApi, examError } from './examApi';

export default function ExamMistakes() {
    const navigate = useNavigate();
    const [catalog, setCatalog] = useState([]);
    const [boardCode, setBoardCode] = useState('');
    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        examApi.catalog().then((data) => setCatalog(data.boards)).catch(() => {});
    }, []);

    useEffect(() => {
        examApi.mistakes(boardCode)
            .then((data) => setRows(data.mistakes))
            .catch((err) => setError(examError(err)));
    }, [boardCode]);

    async function retest() {
        if (!boardCode) {
            setError('Choose an exam before starting a retest.');
            return;
        }
        try {
            const attempt = await examApi.start({ mode: 'MISTAKES', boardCode });
            navigate(`/exam/attempt/${attempt.id}`);
        } catch (err) {
            setError(examError(err));
        }
    }

    return (
        <div className="lp-exam-page">
            <div className="lp-exam-top">
                <div className="lp-exam-brand">
                    <img src="/LP_M_logo.png" alt="" />
                    <div>
                        <p className="lp-exam-kicker">LearnProof</p>
                        <h1>Mistake vault</h1>
                        <p>Questions you got wrong. A later correct answer clears them.</p>
                    </div>
                </div>
                <Link to="/exam">Back to exams</Link>
            </div>
            <div className="lp-exam-links" style={{ marginBottom: 16 }}>
                <select value={boardCode} onChange={(event) => setBoardCode(event.target.value)}>
                    <option value="">All exams</option>
                    {catalog.map((board) => <option key={board.code} value={board.code}>{board.name}</option>)}
                </select>
                <button className="lp-exam-button lp-exam-button-primary" type="button" onClick={retest}>Retest this exam</button>
            </div>
            {error ? <p className="lp-exam-error">{error}</p> : null}
            {!rows ? <p>Loading...</p> : rows.length === 0 ? <p>No open mistakes.</p> : rows.map((row) => (
                <article key={row.questionId} className="lp-exam-card" style={{ marginBottom: 10 }}>
                    <strong>{row.boardName} · {row.subjectName} · {row.chapterName}</strong>
                    <div><QuizMathText text={row.stem} /></div>
                </article>
            ))}
        </div>
    );
}
