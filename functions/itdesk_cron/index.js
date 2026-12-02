const catalyst = require('zcatalyst-sdk-node');

/**
 * Catalyst Cron Function: Evaluates SLA breach deadlines across open tickets.
 */
module.exports = async (cronDetails, context) => {
  const app = catalyst.initialize(context);
  const zcql = app.zcql();
  const nowIso = new Date().toISOString();

  try {
    const openTickets = await zcql.executeZCQLQuery(
      "SELECT ROWID, org_id, ticket_number, resolution_due_at, sla_breached, status FROM Tickets WHERE sla_breached = false"
    );

    let breachesDetected = 0;
    const ticketsTable = app.datastore().table('Tickets');
    const slaEventsTable = app.datastore().table('SLAEvents');

    for (const row of openTickets) {
      const t = row.Tickets;
      if (!t || ['resolved', 'closed'].includes(t.status)) continue;
      if (t.resolution_due_at && t.resolution_due_at < nowIso) {
        breachesDetected += 1;
        await ticketsTable.updateRow({ ROWID: t.ROWID, sla_breached: true });
        await slaEventsTable.insertRow({
          org_id: String(t.org_id),
          ticket_id: String(t.ROWID),
          sla_config_id: 'auto_cron',
          event_type: 'resolution_breach',
          triggered_at: nowIso,
          notified_users_json: '[]',
        });
      }
    }

    context.closeWithSuccess(`SLA evaluation complete. Breaches flagged: ${breachesDetected}`);
  } catch (err) {
    console.error('itdesk_cron error:', err && err.message ? err.message : err);
    context.closeWithFailure('SLA evaluation job failed');
  }
};
