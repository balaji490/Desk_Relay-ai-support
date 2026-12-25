from db import Session,Settings,Article,User,Ticket,Message,now,Rating,Notification
from knowledge import index

articles=[
 ("Reset your password","On the login page, select Forgot password. Enter the email you registered with and open the link we send you. Choose a new password with at least 10 characters. The link expires in 30 minutes and signing in again ends your other sessions."),
 ("Download an invoice","Open Billing, select Invoice history, then choose the month you need. Select Download PDF to save your invoice. Only workspace owners can download invoices."),
 ("Track a delivery","Find the tracking link in your dispatch email or go to Orders and select Track delivery. Carriers can take up to 24 hours to show the first scan."),
 ("Shipping times","Standard shipping takes 3–5 business days after dispatch. Express shipping takes 1–2 business days. Weekends and public holidays are excluded."),
 ("Invite a teammate","From Team, choose Invite, enter your teammate’s email address and select a role. Only admins can invite staff. Invitations expire after 30 minutes."),
 ("Attach files to a ticket","Choose the paperclip in the ticket composer to attach one PDF, Markdown, text, PNG or JPEG file up to 3 MB. Send a separate reply for each additional file.")
]

def seed():
    with Session() as db:
        u=db.query(User).filter_by(email="customer@relay.test").first()
        if not u or db.query(Ticket).first():
            return
        a=db.query(User).filter_by(email="agent@relay.test").one()
        cfg=db.get(Settings,1)
        for title,body in articles:
            item=Article(title=title,body=body)
            db.add(item)
            index(db,item,cfg)
        for i,(title,body,status,priority) in enumerate([
            ("Exporting last month’s invoices","Where can I get a PDF copy of my invoice?","Resolved","Normal"),
            ("Delivery to a new office","Can you check the delivery address on my order?","Resolved","Low"),
            ("Missing tracking details","My order has shipped but the tracking link hasn’t updated.","Pending","Normal"),
            ("Duplicate subscription charge","I was charged twice this month. Can you refund one payment?","Open","Urgent"),
            ("Can’t invite a teammate","I’m trying to add a colleague to the workspace. Where is the invite button?","Open","High"),
            ("Need a copy of my receipt","How do I download an invoice for December?","Open","Normal")
        ]):
            start=now()-(5-i)*86400-720
            t=Ticket(customer=u.id,subject=title,agent=a.id if i<4 else None,status=status,priority=priority,created=start,updated=start+360,approval="Pending" if i==3 else "")
            db.add(t)
            db.flush()
            db.add(Message(ticket=t.id,author=u.id,body=body,created=start))
            if i<3:
                t.first_reply=start+360
                m=Message(ticket=t.id,author=a.id,body=[articles[1][1],"We confirmed the new address with dispatch. Your delivery is on its way.",articles[2][1]][i],created=start+360)
                db.add(m)
                db.flush()
                if i<2:
                    db.add(Rating(message=m.id,user=u.id,score=1))
            if i in (2,5):
                db.add(Notification(user=u.id if i==2 else a.id,ticket=t.id,text=title))
        db.commit()

