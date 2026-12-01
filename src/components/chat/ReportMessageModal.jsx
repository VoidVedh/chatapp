import { useState } from 'react';
import { Modal } from '../common/Modal';
import { REPORT_REASONS } from '../../utils/constants';
import { reportMessage } from '../../services/userService';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';

export function ReportMessageModal({
  open,
  onClose,
  message,
  conversationId,
  reporterId,
  onNotify,
}) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!message) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const fullReason = details.trim() ? `${reason}: ${details.trim()}` : reason;
      await reportMessage({
        reporterId,
        reportedUserId: message.senderId,
        conversationId,
        messageId: message.id,
        messagePreview: message.text || message.attachment?.name || '[Attachment]',
        reason: fullReason,
      });
      onNotify({ message: 'Report submitted for review.', type: 'success' });
      setDetails('');
      onClose();
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Report message">
      <div className="alert alert-info">
        Reporting message from <strong>{message.senderName}</strong>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-field">
          <label className="form-label" htmlFor="report-reason">
            Reason
          </label>
          <select
            id="report-reason"
            className="select"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {REPORT_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="report-details">
            Additional details (optional)
          </label>
          <textarea
            id="report-details"
            className="textarea"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={350}
            placeholder="Add context to help moderators review this report..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-danger" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
