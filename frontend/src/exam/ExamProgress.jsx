import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { examApi, examError } from './examApi';

export default function ExamProgress() {
    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        examApi.progress()
            .then((data) => setRows(data.attempts))
            .catch((err) => setError(examError(err)));
    }, []);

    return (
        <div className="lp-exam-page">
            <div className="lp-exam-top">
                <div className="lp-exam-brand">
                    <img src="/LP_M_logo.png" alt="" />
                    <div>
                        <p className="lp-exam-kicker">LearnProof</p>
                        <h1>Progress</h1>
                        <p>Finished exam papers. Video lessons stay on the dashboard.</p>
                    </div>
                </div>
                <Link to="/exam">Back to exams</Link>
            </div>
            {error ? <p className="lp-exam-error">{error}</p> : null}
            {!rows ? <p>Loading...</p> : rows.length === 0 ? <p>No finished papers yet.</p> : (
                <table className="lp-exam-table">
                    <thead>
                        <tr>
                            <th>Paper</th>
                            <th>Exam</th>
                            <th>Score</th>
                            <th>Correct</th>
                            <th>Wrong</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.id}>
                                <td>{row.title}</td>
                                <td>{row.boardName}</td>
                                <td>{row.score} / {row.maxScore}</td>
                                <td>{row.correctCount}</td>
                                <td>{row.wrongCount}</td>
                                <td><Link to={`/exam/result/${row.id}`}>Scorecard</Link></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}
