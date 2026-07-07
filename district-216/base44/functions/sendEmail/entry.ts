import { createClientFromRequest } from './_shared/base44-compat.ts';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // Verify user is authenticated
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { type, data } = await req.json();

        let emailContent = {};

        switch (type) {
            case 'rsvp_confirmation':
                emailContent = {
                    subject: `You're confirmed for ${data.event_title}!`,
                    body: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <div style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
                                <h1 style="color: white; margin: 0; font-size: 28px;">DISTRICT 216</h1>
                            </div>
                            
                            <div style="background: #f9f9f9; padding: 40px;">
                                <h2 style="color: #3210FC; font-size: 24px;">You're Going!</h2>
                                <p style="font-size: 16px; color: #333;">Hi ${data.user_name},</p>
                                <p style="font-size: 16px; color: #333;">Your RSVP for <strong>${data.event_title}</strong> has been confirmed.</p>
                                
                                <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #3210FC;">
                                    <h3 style="margin-top: 0; color: #3210FC;">Event Details</h3>
                                    <p style="margin: 5px 0;"><strong>Date:</strong> ${data.event_date}</p>
                                    ${data.event_location ? `<p style="margin: 5px 0;"><strong>Location:</strong> ${data.event_location}</p>` : ''}
                                </div>

                                <div style="background: #fff3cd; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #ffc107;">
                                    <h3 style="margin-top: 0; color: #856404;">Your Check-In Information</h3>
                                    <p style="margin: 5px 0;"><strong>Check-In PIN:</strong> <span style="font-size: 24px; font-weight: bold; color: #3210FC; letter-spacing: 3px;">${data.pin}</span></p>
                                    <p style="font-size: 14px; color: #856404; margin-top: 10px;">✓ Present this PIN at the event entrance<br>✓ Or show your QR code from the app</p>
                                </div>

                                <div style="text-align: center; margin: 30px 0;">
                                    <a href="${data.app_url}" style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold; font-size: 16px;">View Event Details</a>
                                </div>

                                <p style="font-size: 14px; color: #666;">We can't wait to see you there!</p>
                                <p style="font-size: 14px; color: #666; margin-top: 20px;">— The District 216 Team</p>
                            </div>
                            
                            <div style="background: #20124D; padding: 20px; text-align: center; border-radius: 0 0 10px 10px;">
                                <p style="color: #727CFF; font-size: 12px; margin: 0;">District 216 • The Psychedelic Social Club</p>
                            </div>
                        </div>
                    `
                };
                break;

            case 'welcome_member':
                emailContent = {
                    subject: `Welcome to District 216, ${data.user_name}!`,
                    body: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <div style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
                                <h1 style="color: white; margin: 0; font-size: 28px;">WELCOME TO</h1>
                                <h1 style="color: white; margin: 10px 0 0 0; font-size: 32px;">DISTRICT 216</h1>
                            </div>
                            
                            <div style="background: #f9f9f9; padding: 40px;">
                                <h2 style="color: #3210FC; font-size: 24px;">Your Journey Begins Now</h2>
                                <p style="font-size: 16px; color: #333;">Hi ${data.user_name},</p>
                                <p style="font-size: 16px; color: #333;">Welcome to the community! Your <strong>${data.membership_tier}</strong> membership is now active and ready to explore.</p>
                                
                                <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #3210FC;">
                                    <h3 style="margin-top: 0; color: #3210FC;">✓ Your Membership Details</h3>
                                    <p style="margin: 5px 0;"><strong>Tier:</strong> ${data.membership_tier}</p>
                                    <p style="margin: 5px 0;"><strong>Billing:</strong> ${data.billing_cycle}</p>
                                    <p style="margin: 5px 0;"><strong>Order #:</strong> ${data.order_number}</p>
                                </div>

                                <div style="background: linear-gradient(135deg, #e8f4fd 0%, #f0e8ff 100%); padding: 25px; border-radius: 10px; margin: 20px 0;">
                                    <h3 style="margin-top: 0; color: #3210FC;">Getting Started</h3>
                                    <ul style="color: #333; line-height: 1.8; margin: 10px 0;">
                                        <li><strong>Browse Events</strong> — RSVP to upcoming gatherings</li>
                                        <li><strong>Watch Videos</strong> — Exclusive interviews & content</li>
                                        <li><strong>Join Chat</strong> — Connect with the community</li>
                                        <li><strong>Read Journal</strong> — Latest research & insights</li>
                                        <li><strong>Complete Profile</strong> — Share your journey</li>
                                    </ul>
                                </div>

                                <div style="text-align: center; margin: 30px 0;">
                                    <a href="${data.app_url}" style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold; font-size: 16px;">Explore District 216</a>
                                </div>

                                <div style="background: #d4edda; padding: 15px; border-radius: 8px; margin: 20px 0;">
                                    <p style="margin: 0; color: #155724; font-size: 14px;">✓ Membership activated<br>✓ Welcome notifications sent<br>✓ Full access unlocked</p>
                                </div>

                                <p style="font-size: 14px; color: #666;">Questions? Just reply to this email — we're here to help!</p>
                                <p style="font-size: 14px; color: #666; margin-top: 20px;">— The District 216 Team</p>
                            </div>
                            
                            <div style="background: #20124D; padding: 20px; text-align: center; border-radius: 0 0 10px 10px;">
                                <p style="color: #727CFF; font-size: 12px; margin: 0;">District 216 • For Thinkers, Creators & Trailblazers</p>
                            </div>
                        </div>
                    `
                };
                break;

            case 'event_reminder':
                emailContent = {
                    subject: `Reminder: ${data.event_title} is ${data.time_until}`,
                    body: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <div style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
                                <h1 style="color: white; margin: 0; font-size: 28px;">EVENT REMINDER</h1>
                            </div>
                            
                            <div style="background: #f9f9f9; padding: 40px;">
                                <h2 style="color: #3210FC; font-size: 22px;">${data.event_title}</h2>
                                <p style="font-size: 16px; color: #333;">Hi ${data.user_name},</p>
                                <p style="font-size: 16px; color: #333;">Quick reminder that you're registered for <strong>${data.event_title}</strong> happening <strong>${data.time_until}</strong>!</p>
                                
                                <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #3210FC;">
                                    <h3 style="margin-top: 0; color: #3210FC;">Event Details</h3>
                                    <p style="margin: 5px 0;"><strong>Date & Time:</strong> ${data.event_date}</p>
                                    ${data.event_location ? `<p style="margin: 5px 0;"><strong>Location:</strong> ${data.event_location}</p>` : ''}
                                </div>

                                <div style="background: #fff3cd; padding: 20px; border-radius: 10px; margin: 20px 0;">
                                    <p style="margin: 0; color: #856404;"><strong>Your Check-In PIN:</strong> <span style="font-size: 22px; font-weight: bold; color: #3210FC; letter-spacing: 3px;">${data.pin}</span></p>
                                </div>

                                <div style="text-align: center; margin: 30px 0;">
                                    <a href="${data.app_url}" style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold; font-size: 16px;">View Event & QR Code</a>
                                </div>

                                <p style="font-size: 14px; color: #666;">See you soon!</p>
                                <p style="font-size: 14px; color: #666; margin-top: 20px;">— The District 216 Team</p>
                            </div>
                            
                            <div style="background: #20124D; padding: 20px; text-align: center; border-radius: 0 0 10px 10px;">
                                <p style="color: #727CFF; font-size: 12px; margin: 0;">District 216 • The Psychedelic Social Club</p>
                            </div>
                        </div>
                    `
                };
                break;

            case 'check_in_confirmation':
                emailContent = {
                    subject: `Thanks for attending ${data.event_title}!`,
                    body: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <div style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
                                <h1 style="color: white; margin: 0; font-size: 28px;">THANKS FOR ATTENDING!</h1>
                            </div>
                            
                            <div style="background: #f9f9f9; padding: 40px;">
                                <h2 style="color: #3210FC; font-size: 22px;">${data.event_title}</h2>
                                <p style="font-size: 16px; color: #333;">Hi ${data.user_name},</p>
                                <p style="font-size: 16px; color: #333;">Thank you for joining us at <strong>${data.event_title}</strong>! We hope you had an amazing experience.</p>
                                
                                <div style="background: #d4edda; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #28a745;">
                                    <p style="margin: 0; color: #155724;"><strong>✓ Checked In:</strong> ${data.check_in_time}</p>
                                </div>

                                <div style="background: white; padding: 20px; border-radius: 10px; margin: 20px 0;">
                                    <h3 style="margin-top: 0; color: #3210FC;">What's Next?</h3>
                                    <ul style="color: #333; line-height: 1.8;">
                                        <li>Check out upcoming events</li>
                                        <li>Share your experience in community chat</li>
                                        <li>Connect with other members</li>
                                        <li>Browse exclusive video content</li>
                                    </ul>
                                </div>

                                <div style="text-align: center; margin: 30px 0;">
                                    <a href="${data.app_url}" style="background: linear-gradient(135deg, #3210FC 0%, #727CFF 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold; font-size: 16px;">Browse More Events</a>
                                </div>

                                <p style="font-size: 14px; color: #666;">We look forward to seeing you at the next event!</p>
                                <p style="font-size: 14px; color: #666; margin-top: 20px;">— The District 216 Team</p>
                            </div>
                            
                            <div style="background: #20124D; padding: 20px; text-align: center; border-radius: 0 0 10px 10px;">
                                <p style="color: #727CFF; font-size: 12px; margin: 0;">District 216 • The Psychedelic Social Club</p>
                            </div>
                        </div>
                    `
                };
                break;

            default:
                return Response.json({ error: 'Invalid email type' }, { status: 400 });
        }

        // Send email using Core integration
        await base44.integrations.Core.SendEmail({
            from_name: 'District 216',
            to: data.recipient_email,
            subject: emailContent.subject,
            body: emailContent.body
        });

        return Response.json({ 
            success: true,
            message: 'Email sent successfully',
            email_type: type
        });

    } catch (error) {
        console.error('Email error:', error);
        return Response.json({ 
            error: error.message,
            details: 'Failed to send email. Please check logs for details.'
        }, { status: 500 });
    }
});