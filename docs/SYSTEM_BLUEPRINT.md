# System Blueprint (current)

This document summarises the approved System Guide. Where an older note conflicts with this file, this file and the project owner's System Guide win.

## Scope

One integrated application and database for two campuses: **Gidan Kwano (GK)** and **Bosso**. Each campus has its own members, Main House Executive Council, units, families, programs, announcements and attendance. Public information may be visible across campuses; restricted records stay campus-scoped.

DCG operates at **GK only**. A member has at most one active DCG cell; requesting or being added to another cell requires a transfer that ends the previous active membership. No central, sub-zonal or zonal executive structures exist.

## Membership

- General membership activates automatically on registration. No administrator approval is required. New accounts must enter a 6-digit email verification code before opening the member dashboard; accounts created before this rule was introduced are grandfathered.
- Registration collects full name, email, password, phone, gender, campus, department, academic level, location and a required profile photo.
- Matric number is optional.
- Members can belong to multiple units. Unit membership requires Unit Head approval.
- Members belong to the family for their forum. Family membership requires Forum Head approval.
- Pending or rejected unit/family applications never affect general membership.
- Members can withdraw pending applications and leave units.
- Graduates keep accounts and history but lose ordinary student/member privileges.
- Family reassignment is an authorized administrative process, never self-service.

## Campuses and families

| Academic level | Family |
|---|---|
| 100L | Shalom |
| 200L | Parah |
| 300L | Rehoboth |
| 400L | Glory |
| 500L | Beacon |

Family identities follow their forums as students progress. There are five forum identities. Each identity has a separate GK group and Bosso group, so administrative views show five families with campus-specific groups rather than ten independent families.

### FYB Cord

The FYB Cord is the current 500L Forum Head. Every Forum Head becomes an FYB Cord when their forum reaches 500L. The person remains the Forum Head. This is a dual designation on one person and one family-head relationship. There is no separate FYB appointment, duplicate identity or second family-head record.

## Units

| Unit | Head designation |
|---|---|
| Prayer | Prayer Cord |
| Bible Study | Bible Study Cord |
| Ushering | Ushering Cord |
| Technical | Technical Cord |
| Choir (The Lord's Habitation, TLH) | Music Director |
| Press | Press Cord |
| Evangelism | Evangelism Cord |
| Drama | Drama Cord |
| Academic | Academic Cord |

There are nine unit types. Each campus has its own operational unit group and Unit Head, so administrative views show nine units with GK and Bosso groups rather than eighteen independent units.

Unit membership is campus-specific. A member may join multiple units. Unit Heads are members of the campus Main House Executive Council and carry the Campus Exco classification. Other unit executives carry an official position and the Unit Exco classification; they receive no administrative access.

## Main House Executive Council

President · Vice-President · General Secretary · Assistant General Secretary · Financial Secretary · Treasurer · Sisters and Welfare Cord (one person, two designations) · Brothers Cord · FYB Cord · all Unit Heads.

The list is configurable. Council membership is campus-based. Executive tags identify people; they do not grant permissions.

Every Forum Head is a Level Cord. The 500L Forum Head remains the Forum Head and also holds the FYB Cord and Campus Exco classifications on the same person. Other family executives carry an official position and the Family Exco classification without administrative access.

## Authorization

Roles, profile tags, permissions, campus scope, resource scope and gender restrictions are separate concepts.

- **General campus administrators:** President, Vice-President, General Secretary, AGS only.
- **Unit Heads:** administer only their own unit.
- **Forum Heads:** administer only their own family; every Forum Head is a Level Cord.
- **Unit/family executives:** official positions and classification only; no administrative access unless a separate announcement-only role is granted.
- **Brothers Cord:** brothers' records only.
- **Sisters and Welfare Cord:** sisters' records only.
- **Super Administrator:** separate system-level technical administration. Never a substitute for campus leadership access.

Every administrative action checks the authenticated actor, active role/designation, campus scope, resource ownership, gender restriction and the specific permission. Enforcement is server-side.

## System maintenance

The Super Administrator can preview and bulk-clear operational data by campus and record creation date/time: users, sessions, audit logs, DCG groups, announcements, programs, notifications and stored files. Bulk cleanup requires a reason and the exact confirmation phrase `DELETE SELECTED DATA`, writes a `system.bulk_cleanup` audit entry and queues Cloudinary deletion jobs. It is separate from ordinary campus administration.

## Programs and announcements

The Cardinal Programs are reference names, not an enum or mandatory dropdown:

Freshers' Summit · Discipleship Training · Leadership Training Programme · Bible Training · Missions & Evangelism Training · DCG Facilitators Training · Post Campus Training · Project 10:10 (LIFE Outreach) · Easter Discipleship Conference · Advanced Leadership Training Programme · Leadership Training Conference · National Delegates Prayer Conference · National Missions Conference.

Creators enter their own program/announcement titles. Programs may be scoped to campus, unit, family, DCG or another authorized scope.

Announcements may target public visitors, all members, both campuses, one campus, one unit, one family or DCG members. They support attachments, images, pinning, expiry, audience restrictions and creator attribution. Only authorized users may publish to restricted audiences.

## Attendance

Attendance exists for campus, unit, family and DCG programs. Methods are authorized manual marking and QR check-in.

Each event has one static QR code for its lifetime. No rotating QR codes. The system binds the token to the event, accepts check-in only while the session is active, prevents duplicate records, records timestamps, supports audited corrections and logs check-in attempts. A QR code alone cannot prove physical presence; supervision and anti-fraud controls remain necessary.

## Files and email

Cloudinary is the storage provider behind a provider-independent interface. Server-side credentials only. Images are compressed, PDFs are supported, audio/video are rejected, and limits are configurable. Private files are streamed through an authorized route; metadata and audit records live in PostgreSQL.

Email uses the existing NIFES Gmail account through SMTP and Nodemailer, with a Gmail App Password. The email provider sits behind a provider-independent notification service. In-app notifications work independently of email.

## Access levels

Public · authenticated member · scoped administrator · Super Administrator. Private member information, contact details and attendance records are restricted. Public leadership cards expose call/WhatsApp actions but not visible phone-number text. Profile photos are public member-facing identifiers. GK and Bosso restricted data remain separated.
