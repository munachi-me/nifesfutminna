export const SITE = {
  name: "NIFES FUTMinna",
  shortName: "NIFES FUTMinna",
  legalName: "Nigeria Fellowship of Evangelical Students, FUTMinna Chapter",
  domain: "nifesfutminna.com.ng",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "https://nifesfutminna.com.ng",
  email: "nifesfutminna25@gmail.com",
  description:
    "The campus fellowship of the Nigeria Fellowship of Evangelical Students at the Federal University of Technology, Minna — reaching and discipling students at Gidan Kwano and Bosso.",
  tagline: "Students reaching students for Christ.",
  campuses: ["Gidan Kwano (GK)", "Bosso"],
  national: {
    name: "Nigeria Fellowship of Evangelical Students",
    shortName: "NIFES",
    url: "https://nifes.org.ng/",
    aboutUrl: "https://nifes.org.ng/about-us/",
    historyUrl: "https://updates.nifes.org.ng/our-history",
    valuesUrl: "https://nifes.org.ng/core-values/",
    doctrineUrl: "https://nifes.org.ng/our-doctrinal-statement/",
    philosophyUrl: "https://nifes.org.ng/our-philosophy/",
    distinctivesUrl: "https://nifes.org.ng/our-distinctive",
    trainingsUrl: "https://trainings.nifes.org.ng/about-us/",
  },
} as const;

/** Single source of truth for official NIFES FUTMinna social destinations. */
export const SOCIALS = [
  { key: "facebook", label: "Facebook", handle: "@nifesfutminnaofficial", href: "https://www.facebook.com/nifesfutminnaofficial", blurb: "Fellowship life and pictorials" },
  { key: "instagram", label: "Instagram", handle: "@nifesfutminna", href: "https://www.instagram.com/nifesfutminna?igsh=MXMzZDZzZnR2ZWFsaQ==", blurb: "Fellowship life and updates" },
  { key: "x", label: "X", handle: "@nifesfutminna26", href: "https://x.com/nifesfutminna26", blurb: "Updates and reflections" },
  { key: "tiktok", label: "TikTok", handle: "@nifesfutminna", href: "https://www.tiktok.com/@nifesfutminna", blurb: "Short clips from campus" },
  { key: "youtube", label: "YouTube", handle: "@nifesfutminnaa", href: "https://youtube.com/@nifesfutminnaa", blurb: "Messages and highlights" },
  { key: "spotify", label: "Spotify", handle: "NIFES FUTMinna", href: "https://open.spotify.com/show/0bRcfd9Nz6wG315jKBrO0z", blurb: "Messages and teaching" },
  { key: "audiomack", label: "Audiomack", handle: "NIFESFUTMINNA", href: "https://audiomack.com/NIFESFUTMINNA", blurb: "Audio messages" },
] as const;

export const VISION =
  "To be a movement of Christ-like students in Nigeria's tertiary institutions transforming the campus, and society upon graduation.";

export const MISSION =
  "NIFES exists to reach out to students through evangelism and discipleship training, to mobilize them upon graduation to impact the Campus, Church, and Society with godly values.";

export const AIM = "To win and disciple students for Jesus Christ.";

export const STRATEGIES = [
  {
    title: "Evangelism",
    body: "Helping students reach other students with the gospel of Jesus Christ, on campus and beyond.",
  },
  {
    title: "Discipleship",
    body: "Raising a movement of Christ-like students through personal follow-up, Bible study and practical obedience.",
  },
  {
    title: "Leadership Development",
    body: "Training students in the servant-leadership model of Jesus for godly influence on campus, in the church and in society.",
  },
  {
    title: "Missions",
    body: "Mobilising students to hear God's call to the nations and to discover their place in world evangelisation.",
  },
] as const;

export const CORE_VALUES = [
  {
    title: "Evangelical Heritage",
    summary: "Scripture is our final authority; our teaching flows from the Bible, not denominational tradition.",
    body: "NIFES believes the Bible is God's inspired Word and seeks to live in conformity to it. In matters of faith and conduct, Scripture is the final authority; the fellowship's teaching flows from the Bible rather than from a combination of denominational traditions.",
  },
  {
    title: "Biblical Discipleship",
    summary: "Students are taught to follow Christ consistently and become more like Jesus, not any human leader.",
    body: "Students are taught and challenged to become biblically balanced, practical disciples of Christ in character and conduct. Discipleship is a growing relationship with Jesus, not a one-off event, and the goal is Christlikeness rather than conformity to any human leader.",
  },
  {
    title: "Leadership Development",
    summary: "Students are groomed in the Jesus model of servant-leadership for campus, church and society.",
    body: "Students on campus today will lead families, churches, workplaces and public institutions tomorrow. NIFES grooms them through programmes and exposure in the Jesus model of servant-leadership, building tomorrow's leaders today.",
  },
  {
    title: "Integrity and Accountability",
    summary: "Students are raised to value integrity and remain accountable to themselves, others and God.",
    body: "NIFES seeks to raise students who value integrity and remain accountable to themselves, to others and ultimately to God. Staff and graduates model this through daily life and training, with the aim of inculcating godly values.",
  },
  {
    title: "Students' Initiatives",
    summary: "Students are the target and drivers of the vision, exercising initiative and leadership under Scripture.",
    body: "Students are both the target and the drivers of the NIFES vision. The fellowship gives priority to students' initiative and leadership under biblical principles, because students are dynamic, creative, energetic and willing to be used by God.",
  },
  {
    title: "Interdenominational and Nondenominational",
    summary: "Willing students from every denomination are welcomed and raised in an evangelical way.",
    body: "NIFES welcomes willing students from every church denomination and raises them in an evangelical way. It complements the ministry of the local church without becoming a denomination or seeking to become one; on campus, it seeks to express the body of Christ.",
  },
  {
    title: "Missions",
    summary: "Students are helped to hear God's call to world evangelisation and find their place in it.",
    body: "NIFES believes in God's global mission of bringing the lost to the saving knowledge of Christ. It helps students hear the call to world evangelisation and discover their place of maximum participation, at home or abroad.",
  },
  {
    title: "Academic and Vocational Excellence",
    summary: "Students are guided to steward their skills and studies for God's glory in every sphere.",
    body: "NIFES provides educational and career guidance and challenges students to steward their personal skills and vocational opportunities for God's glory — in the school community, at home and in the marketplace.",
  },
  {
    title: "Promotion of Reading Culture",
    summary: "Evangelical literature is treated as a discipleship tool, alongside conference books and other resources.",
    body: "NIFES treats evangelical literature as a discipleship tool. It produces and distributes material with sound biblical and evangelical principles, and encourages students to read Christian literature, conference books and other resources.",
  },
  {
    title: "Promoting Christian Maturity Through Small Groups",
    summary: "Discipleship Cell Groups nurture maturity, care and accountability in smaller settings.",
    body: "Jesus invested in a small group of disciples. NIFES believes spiritual growth is nurtured more intentionally in smaller numbers, and uses Discipleship Cell Groups on campuses to encourage maturity, care and accountability.",
  },
] as const;

export const DOCTRINE = [
  "The unity of the Father, Son and Holy Spirit in the Godhead.",
  "The sovereignty of God in creation, revelation, redemption and final judgment.",
  "The divine inspiration and trustworthiness of the entire Scriptures — the Holy Bible — as the inspired Word of God and its supreme authority in all matters of faith and conduct.",
  "The universal sinfulness and guilt of humanity since the fall, rendering every person subject to God's wrath and condemnation.",
  "The virgin birth of Jesus Christ, God's only Son, who was conceived by the Holy Spirit.",
  "Redemption from the guilt, penalty and power of sin only through the sacrificial death on the cross of the Lord Jesus Christ, the incarnate Son of God.",
  "The bodily resurrection of the Lord Jesus Christ from the dead and His ascension to the right hand of God the Father for the justification and empowerment of the believer.",
  "The necessity of the work of the Holy Spirit to make the death of Christ effective to the individual sinner, granting repentance towards God and faith in Jesus Christ.",
  "The indwelling and work of the Holy Spirit as promised to every believer, with spiritual gifts for the edification of the Church, Christian service and the fruit of the Spirit in the believer's character.",
  "The universal Church, which is the body of Christ, to which all believers belong and in which the Holy Spirit freely distributes His gifts for the benefit of believers in local churches.",
  "The expectation of the personal return of the Lord Jesus Christ from heaven.",
] as const;

export const OBJECTIVES = [
  "Equip Christian students for evangelism, especially among fellow students on campuses.",
  "Nurture Christian students through personal discipleship so that they grow into maturity in Christ.",
  "Mobilise students for missions and create mission awareness among students, staff and associates.",
  "Train students in biblical leadership for godly roles in the church and society.",
  "Prepare and equip Christian students to meet the cardinal objectives of NIFES as provided for in its constitution.",
  "Promote and support Christian literary work and Christian library services.",
] as const;

export const PHILOSOPHY = [
  'The basic principle of NIFES is "Students reaching students for Christ." Staff and associates partner to equip students to reach other students on campus with the gospel, while students remain the target and the drivers of the vision.',
  "Commitment to student leadership does not mean there is no place for staff and associates. NIFES seeks a partnership of mutual respect in which students, staff and associates exercise responsibility in their proper areas of calling, scope and competence.",
  "The result is neither an unled movement nor a staff-run organisation. It is a student-led fellowship, supported by trusted staff and associates, where biblical leadership is learned by serving real people in a real campus community.",
] as const;

export const NATIONAL_HISTORY = [
  {
    year: "Post-war",
    title: "A global student movement takes shape",
    body: "Leaders of national evangelical student movements from Europe, Asia, North America and the South Pacific met at Harvard University to form the International Fellowship of Evangelical Students (IFES). The vision of evangelical student witness in Africa was influenced by British graduates from the Inter-Varsity Fellowship, including Freddy Crittenden, a former Oxford student president who had served as a missionary in Africa.",
  },
  {
    year: "1950s–1960s",
    title: "West African student witness grows",
    body: "The Pan-African Fellowship of Evangelical Students (PAFES) linked student groups across English-speaking Africa. The first West African PAFES conference was held in Winneba, Ghana, with delegates from Ibadan, Zaria and Lagos. Gottfried Osei-Mensah served as PAFES travelling secretary for West Africa, and a PAFES conference was later held in Nigeria at Ijabcol Training College, Shagamu.",
  },
  {
    year: "1966",
    title: "The call for a national movement",
    body: "At the 1966 West African PAFES conference, representatives of campus groups were challenged to consider forming a Nigerian national movement. That conversation matured into a decisive step for Nigeria.",
  },
  {
    year: "1967",
    title: "Nigeria takes the step",
    body: "The first Nigerian PAFES conference held at Ilesha from 31 August to 4 September. PAFES West African travelling secretary Gottfried Osei-Mensah challenged the representatives to form a Nigerian national movement. A constitution drafting committee was set up with Ebong Mbipom as chairman and Kunle Obadina as secretary.",
  },
  {
    year: "31 August 1968",
    title: "NIFES is inaugurated in Ilorin",
    body: "Members from eleven evangelical groups in post-secondary institutions met at Bishop Smith Memorial College, Ilorin, Kwara State. Under God, they passed a draft constitution and made themselves available to expand the work among Nigerian post-secondary students under the name Nigeria Fellowship of Evangelical Students.",
  },
  {
    year: "Today",
    title: "A movement on campuses across Nigeria",
    body: "NIFES reports a presence in hundreds of universities and colleges with tens of thousands of students reached yearly through Bible studies, prayer meetings, biblical discipleship and leadership training. The movement is affiliated with IFES and remains committed to students reaching students for Christ.",
  },
] as const;

export const LOCAL_THEMES = [
  {
    label: "Word-centred",
    title: "Rooted in Scripture",
    body: "The chapter's public confession is that it is rooted in the timeless truth of Scripture. Bible study, prayer and personal discipleship are treated as ordinary rhythms of fellowship life, not optional extras.",
  },
  {
    label: "Community",
    title: "A family away from home",
    body: "NIFES FUTMinna seeks to be a welcoming community where students from different departments, denominations and campuses form friendships, share burdens, pray together and grow in Christ.",
  },
  {
    label: "Mission",
    title: "Mission-minded on campus and beyond",
    body: "The fellowship encourages students to share the love of Christ on campus, participate in evangelism and missions, and prepare to serve God faithfully in their professions and communities after graduation.",
  },
] as const;

export const WEEKLY_SCHEDULE = [
  { day: "Sunday", activity: "Sunday Service", time: "2:30 PM", campuses: "GK & Bosso" },
  { day: "Tuesday", activity: "Prayer Meeting", time: "7:00 PM", campuses: "GK & Bosso" },
  { day: "Thursday", activity: "Bible Study", time: "7:00 PM", campuses: "GK & Bosso" },
] as const;

export const WEEKLY_SCHEDULE_NOTE =
  "DCG activities may occasionally affect the Tuesday meeting. Any change will be published as a dated update.";

export const CARDINAL_PROGRAMS = [
  {
    title: "Freshers' Summit",
    body: "A welcome and orientation gathering that introduces new students to the fellowship, its vision and the community that will walk with them through campus life.",
  },
  {
    title: "Discipleship Training",
    body: "Practical training that helps members understand personal discipleship, follow-up and the habits of a growing relationship with Jesus Christ.",
  },
  {
    title: "Leadership Training Programme",
    body: "Formation for students who serve or will serve in leadership, with attention to character, servant-leadership and the responsibilities of campus ministry.",
  },
  {
    title: "Bible Training",
    body: "Training in handling Scripture carefully, including study methods and the place of the Bible in discipleship and teaching.",
  },
  {
    title: "Missions & Evangelism Training",
    body: "Equipping students to communicate the gospel clearly, engage their campus and understand God's heart for the nations.",
  },
  {
    title: "DCG Facilitators Training",
    body: "Preparation for students who facilitate Discipleship Cell Groups, with attention to group care, study leadership and discipleship practice.",
  },
  {
    title: "Post Campus Training",
    body: "Preparation for life after university: carrying Christian conviction, service and mission into work, church and community.",
  },
  {
    title: "Project 10:10 (LIFE Outreach)",
    body: "A local outreach emphasis connected to the LIFE vision, calling students to share the abundant life found in Christ.",
  },
  {
    title: "Easter Discipleship Conference",
    body: "A seasonal gathering for teaching, discipleship and reflection on the death and resurrection of Jesus Christ.",
  },
  {
    title: "Advanced Leadership Training Programme",
    body: "Deeper leadership formation for students already carrying responsibility, with a focus on capacity, tenacity and mobilisation.",
  },
  {
    title: "Leadership Training Conference",
    body: "A conference setting for leadership teaching, Bible exposition, seminars and peer learning.",
  },
  {
    title: "National Delegates Prayer Conference",
    body: "A national prayer gathering that brings delegates together for intercession, Scripture engagement and seeking God's direction for the movement.",
  },
  {
    title: "National Missions Conference",
    body: "A national gathering focused on mission awareness, mobilisation and the church's calling to the nations.",
  },
] as const;

export const UNITS = [
  { name: "Prayer", designation: "Prayer Cord", body: "Leads the fellowship in prayer, intercession and dependence on God. Prayer is treated as the engine of campus ministry, not a preliminary activity." },
  { name: "Bible Study", designation: "Bible Study Cord", body: "Promotes careful study of Scripture through small-group Bible studies, study materials and a culture of reading and obeying the Word." },
  { name: "Ushering", designation: "Ushering Cord", body: "Serves the fellowship through hospitality, order, welcome and practical care at gatherings, helping every person feel seen and at home." },
  { name: "Technical", designation: "Technical Cord", body: "Supports fellowship gatherings with sound, lighting and technical production, serving the message and the worshipping community." },
  { name: "Choir (The Lord's Habitation)", designation: "Music Director", body: "Leads the fellowship in worship through music. The Choir is also known as The Lord's Habitation (TLH)." },
  { name: "Press/Media", designation: "Press/Media Cord", body: "Documents fellowship life, communicates through media and supports publicity, photography, design and media coverage of approved activities." },
  { name: "Evangelism", designation: "Evangelism Cord", body: "Mobilises students for campus evangelism, outreach and the joyful work of helping fellow students meet Christ." },
  { name: "Drama", designation: "Drama Cord", body: "Communicates the gospel and Christian truth through drama, storytelling and creative performance." },
  { name: "Academic", designation: "Academic Cord", body: "Encourages academic excellence, study support and vocational stewardship, helping students connect their disciplines with God's purposes." },
] as const;

export const FAMILIES = [
  { level: "100L", name: "Shalom", note: "The 100L forum." },
  { level: "200L", name: "Parah", note: "A campus-specific forum for the 200L group." },
  { level: "300L", name: "Rehoboth", note: "A campus-specific forum for the 300L group." },
  { level: "400L", name: "Glory", note: "A campus-specific forum for the 400L group." },
  { level: "500L", name: "Beacon", note: "The 500L Family LC also carries the FYB Cord designation automatically." },
] as const;

export const ACTIVITIES = [
  { title: "Evangelism", body: "Campus outreach and personal witness, helping students meet Jesus Christ and take their first steps in faith." },
  { title: "Discipleship", body: "Personal follow-up and intentional relationships that help believers grow in character, obedience and Christlikeness." },
  { title: "Bible Study", body: "Small-group study and training in handling Scripture carefully, so that conviction is shaped by the Word rather than by sentiment." },
  { title: "Prayer", body: "Corporate and personal prayer, intercession for the campus, the church and the nation, and dependence on the Holy Spirit." },
  { title: "Missions", body: "Mission awareness, mobilisation and participation in God's global purpose, beginning on campus and extending to the nations." },
  { title: "Leadership Development", body: "Training students in servant-leadership, character and practical responsibility for the church and society." },
  { title: "Christian Fellowship", body: "A welcoming community where students worship, eat, study, pray and carry one another's burdens together." },
  { title: "Academic and Vocational Development", body: "Encouragement toward excellence, career guidance and the stewardship of skills for God's glory." },
] as const;

export const GALLERY_CATEGORIES = [
  { title: "Worship and celebration", body: "Corporate worship, celebration services and the gathered life of the fellowship." },
  { title: "Discipleship and Bible study", body: "Small groups, teaching, training and the quieter work of growing in Christ." },
  { title: "Evangelism and missions", body: "Outreach, campus witness and mission mobilisation." },
  { title: "Leadership and conferences", body: "Training, conferences and the formation of student leaders." },
] as const;

export const MEDIA_POLICY = [
  "We publish photographs and videos only where the chapter or the original owner has given permission for reuse.",
  "Social media posts are linked to their official platforms; they are not scraped or republished automatically.",
  "Approved media is stored through the application's Cloudinary storage module with captions, alt text and ownership records.",
  "Private member media remains separate from public fellowship media.",
] as const;

export const FAQS = [
  {
    q: "Do I need to be a member of a particular church to join?",
    a: "No. NIFES is interdenominational and nondenominational. It welcomes willing students from any church background and complements the ministry of the local church without becoming a denomination.",
  },
  {
    q: "Does registration require approval?",
    a: "General membership activates immediately when you create an account. Unit and forum membership are different: those require approval from the relevant Unit Head or Family LC.",
  },
  {
    q: "What is the difference between a unit and a forum?",
    a: "A unit is a serving team such as Prayer, Bible Study, Choir or Media. A forum is a community that follows your academic level and provides belonging, care and discipleship.",
  },
  {
    q: "What is DCG?",
    a: "DCG stands for Discipleship Cell Group. It is a smaller discipleship setting for study, care and accountability. DCG currently operates at the GK campus.",
  },
  {
    q: "Can external organisations request unit services?",
    a: "Yes. External individuals and organisations can request services such as media coverage through the public service request form. Requests are reviewed by the relevant unit and authorized leadership.",
  },
] as const;
