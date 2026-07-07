import { createClientFromRequest } from '../_shared/base44-compat.ts';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // Verify cron secret for scheduled execution
        const url = new URL(req.url);
        const cronSecret = url.searchParams.get('secret');
        
        if (cronSecret !== Deno.env.get('CRON_SECRET')) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const now = new Date();
        const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // Get all confirmed assignments with shifts in the next 24 hours
        const allAssignments = await base44.asServiceRole.entities.VolunteerAssignment.filter({
            status: 'confirmed',
            reminder_sent: false
        });

        const allShifts = await base44.asServiceRole.entities.VolunteerShift.list();
        const allEvents = await base44.asServiceRole.entities.Event.list();

        const assignmentsToRemind = [];

        for (const assignment of allAssignments) {
            const shift = allShifts.find(s => s.id === assignment.shift_id);
            if (!shift) continue;

            const shiftStart = new Date(shift.start_time);
            if (shiftStart > now && shiftStart <= twentyFourHoursFromNow) {
                const event = allEvents.find(e => e.id === assignment.event_id);
                assignmentsToRemind.push({ assignment, shift, event });
            }
        }

        const results = [];

        for (const { assignment, shift, event } of assignmentsToRemind) {
            try {
                const startTime = new Date(shift.start_time).toLocaleString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                });

                const endTime = new Date(shift.end_time).toLocaleString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                });

                const emailBody = `Hi ${assignment.volunteer_name},

This is a friendly reminder about your upcoming volunteer shift at District 216!

Event: ${event?.title || 'Event'}
Role: ${assignment.role_name}
Date & Time: ${startTime} - ${endTime}${shift.location ? `\nLocation: ${shift.location}` : ''}

${shift.special_instructions ? `Important Instructions:\n${shift.special_instructions}\n\n` : ''}Please arrive 15 minutes early for check-in.

Thank you for being part of the District 216 community! Your dedication helps make our events successful.

If you can no longer make it, please contact us as soon as possible.

Best regards,
District 216 Team`;

                await base44.asServiceRole.integrations.Core.SendEmail({
                    to: assignment.volunteer_email,
                    subject: `⏰ Reminder: Volunteer Shift Tomorrow - ${event?.title}`,
                    body: emailBody
                });

                await base44.asServiceRole.entities.VolunteerAssignment.update(assignment.id, {
                    reminder_sent: true,
                    reminder_sent_date: new Date().toISOString()
                });

                results.push({
                    volunteer: assignment.volunteer_name,
                    email: assignment.volunteer_email,
                    status: 'sent'
                });
            } catch (error) {
                results.push({
                    volunteer: assignment.volunteer_name,
                    email: assignment.volunteer_email,
                    status: 'failed',
                    error: error.message
                });
            }
        }

        return Response.json({
            success: true,
            message: `Processed ${results.length} reminders`,
            reminders_sent: results.filter(r => r.status === 'sent').length,
            failed: results.filter(r => r.status === 'failed').length,
            details: results
        });
    } catch (error) {
        return Response.json({ 
            success: false,
            error: error.message 
        }, { status: 500 });
    }
});