import { createClientFromRequest } from '../_shared/base44-compat.ts';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { filter_type, filter_value, subject, message } = body;

        if (!subject || !message) {
            return Response.json({ 
                error: 'Subject and message are required' 
            }, { status: 400 });
        }

        let recipients = [];
        const allAssignments = await base44.entities.VolunteerAssignment.list();

        switch (filter_type) {
            case 'event':
                recipients = allAssignments.filter(a => a.event_id === filter_value);
                break;
            
            case 'role':
                recipients = allAssignments.filter(a => a.role_name === filter_value);
                break;
            
            case 'status':
                recipients = allAssignments.filter(a => a.status === filter_value);
                break;
            
            case 'all_confirmed':
                recipients = allAssignments.filter(a => a.status === 'confirmed');
                break;
            
            case 'all':
                recipients = allAssignments;
                break;
            
            default:
                return Response.json({ 
                    error: 'Invalid filter type' 
                }, { status: 400 });
        }

        // Remove duplicates by email
        const uniqueRecipients = Array.from(
            new Map(recipients.map(r => [r.volunteer_email, r])).values()
        );

        const results = [];

        for (const recipient of uniqueRecipients) {
            try {
                const personalizedMessage = message
                    .replace(/\{name\}/g, recipient.volunteer_name)
                    .replace(/\{email\}/g, recipient.volunteer_email)
                    .replace(/\{role\}/g, recipient.role_name || 'Volunteer');

                await base44.integrations.Core.SendEmail({
                    to: recipient.volunteer_email,
                    subject: subject,
                    body: personalizedMessage
                });

                results.push({
                    email: recipient.volunteer_email,
                    name: recipient.volunteer_name,
                    status: 'sent'
                });
            } catch (error) {
                results.push({
                    email: recipient.volunteer_email,
                    name: recipient.volunteer_name,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        return Response.json({
            success: true,
            message: `Sent messages to ${results.filter(r => r.status === 'sent').length} volunteers`,
            total_recipients: uniqueRecipients.length,
            sent: results.filter(r => r.status === 'sent').length,
            failed: results.filter(r => r.status === 'failed').length,
            details: results
        });
    } catch (error) {
        return Response.json({ 
            error: error.message 
        }, { status: 500 });
    }
});