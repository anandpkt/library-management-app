import { formatDate, isOverdue } from "../constants.js";

export default function LoanTable({ loans, onReturn }) {
  if (loans.length === 0) {
    return (
      <div className="panel empty">
        <p>No loans to show here.</p>
      </div>
    );
  }

  return (
    <div className="panel table-wrap">
      <table>
        <thead>
          <tr>
            <th>Book</th>
            <th>Borrower</th>
            <th>Issued</th>
            <th>Due</th>
            <th>Status</th>
            <th><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {loans.map((l) => (
            <tr key={l.id}>
              <td>
                <div className="title">{l.book ? l.book.title : "Deleted book"}</div>
                <div className="muted">{l.book ? l.book.author : ""}</div>
              </td>
              <td>
                <div>{l.borrowerName}</div>
                <div className="muted">{l.borrowerId}</div>
              </td>
              <td>{formatDate(l.issuedAt)}</td>
              <td>{formatDate(l.dueDate)}</td>
              <td>
                {l.returnedAt ? (
                  <span className="badge done">Returned {formatDate(l.returnedAt)}</span>
                ) : isOverdue(l) ? (
                  <span className="badge out">Overdue</span>
                ) : (
                  <span className="badge ok">Issued</span>
                )}
              </td>
              <td className="row-actions">
                {!l.returnedAt && (
                  <button className="btn small" onClick={() => onReturn(l.id)}>
                    Mark returned
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
