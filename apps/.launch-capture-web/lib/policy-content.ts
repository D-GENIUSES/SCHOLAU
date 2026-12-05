import type { PolicySection } from "@/components/legal/policy-layout";

export const privacySections: PolicySection[] = [
  { id: "operator", title: "1. About this policy", paragraphs: [
    "SCHOLAU is a university learning platform. This policy explains how we handle your information when you use our website and learning accounts. For questions or requests, email johnnwaokolo01@gmail.com.",
    "University names and course titles describe learning content. They do not imply a partnership or endorsement. Other websites and university systems have their own privacy policies."
  ] },
  { id: "information", title: "2. Information we collect", paragraphs: [
    "We collect account details such as your email, username, display name, optional profile photo, age declaration and acceptance of our terms. Supabase Auth handles sign-in credentials.",
    "We save your academic details, course choices, lesson progress, quiz answers, scores, XP, streaks and rewards. Social features also use friend connections, invitations and battle results.",
    "We handle lecturer applications, support messages, notification preferences and push subscriptions when enabled. Our hosting and sign-in services may process browser details, IP addresses and security logs. If guardian verification becomes available, we will also keep the information needed to verify consent."
  ] },
  { id: "google-sign-in", title: "3. Google sign-in", paragraphs: [
    "If you sign in with Google, we receive your Google account identifier, email, name and profile picture through Supabase Auth. We use them to sign you in, manage your account and show your profile. We do not receive your Google password or request access to Gmail, Drive, calendars or contacts. You can use email and password instead.",
    "We do not sell Google user data, use it for advertising or use it to train AI models. We share it only with providers needed to run and secure these features, or when required by law. Authorized administrators may access account details for support and security.",
    "You can disconnect SCHOLAU through your Google Account’s third-party connections settings. This stops future authorization but does not delete your SCHOLAU account. Request deletion in Profile or by email. The retention and deletion rules below also apply to Google account information."
  ] },
  { id: "purposes", title: "4. How we use information", paragraphs: [
    "We use your information to run your account, match courses, save progress, provide quizzes and battles, deliver notifications, answer support requests and prevent abuse.",
    "Depending on the activity, we rely on providing the service under a contract, legitimate interests such as security and support, legal requirements or consent where required. Optional push notifications need your permission. You can withdraw consent, although the affected feature may stop working. Accepting our terms does not give permission for unrelated uses."
  ] },
  { id: "visibility", title: "5. Who can see it", paragraphs: [
    "Other users may see your username, display name, profile picture, XP and relevant battle results in profiles, social features and competitions. You can change leaderboard visibility in Profile. This does not remove your identity from friendships or battle history. Your email and detailed XP records are not public leaderboard fields.",
    "Authorized administrators can access information needed for support, safety and account management. Approved lecturers have access limited to their assigned role and courses.",
    "We use Supabase for accounts, databases and storage, Vercel for hosting, and Cloudflare R2 for private learning assets. Email and browser push providers handle delivery. Providers may process information outside Nigeria. Contact us for details about transfers and applicable safeguards. We may also share information when legally required or needed to protect rights and security."
  ] },
  { id: "cookies", title: "6. Cookies and browser storage", paragraphs: [
    "We use cookies and browser storage to keep you signed in, remember preferences and support the installed app and caching. You can manage site data in your browser, but blocking essential storage may stop some features from working. Sign out when using a shared device.",
    "No external product analytics or session replay is currently configured. Service records and hosting or security logs are still used. We will explain any future optional analytics and ask for consent where required."
  ] },
  { id: "children", title: "7. Students under 18", paragraphs: [
    "Registration for students under 18 is currently closed. Before opening it, we will require verified parent or guardian consent and an age-appropriate review. Selecting under 18 does not create a learning account.",
    "When available, support will verify guardian authority and consent before issuing an approval code. Guardians can contact support about access, corrections, consent withdrawal or deletion. We will review accounts found to lack required authorization."
  ] },
  { id: "retention", title: "8. Storage, security and deletion", paragraphs: [
    "We keep account and learning information while needed to provide the service, handle support and meet security or legal requirements. We use access controls and restricted administrative access to protect it, but no internet service can guarantee complete security.",
    "To request deletion, open Profile → Settings → Security → Request account deletion, or email us. Support verifies and processes the request; deletion is not immediate. We remove personal account, learning, competition and linked consent records and handle files in storage. Shared course content and other users’ records may remain without your personal attribution.",
    "Some information may be kept for legal obligations, security or disputes. Backup copies may remain temporarily until the provider’s backup cycle expires."
  ] },
  { id: "rights", title: "9. Your choices and rights", paragraphs: [
    "You can update available profile settings and notification or leaderboard preferences. Subject to applicable law, you can request access, correction, deletion, a copy of your data, limits on processing or withdrawal of consent. You can also object to processing or request human review of significant decisions made only by automated systems, where applicable.",
    "Email johnnwaokolo01@gmail.com or use Profile → Settings → Support & privacy → Contact support. We may verify your identity or guardian authority and explain any lawful limits. You can also complain to the Nigeria Data Protection Commission (NDPC). Quiz scores and XP are learning results, not official university decisions."
  ] },
  { id: "updates", title: "10. Changes and contact", paragraphs: [
    "We will update this page and give appropriate notice of important changes. If a change requires new consent, we will ask for it. Privacy and support: johnnwaokolo01@gmail.com."
  ] }
];

export const termsIntro = "Welcome to ScholAU. These Terms of Use explain how you may use our website, learning accounts and related services, and how we handle information connected with your use. “ScholAU”, “we”, “us” and “our” refer to the ScholAU service, and “you” refers to its users.";
export const termsEffectiveDate = "30 November 2026";
export const termsContact = "info@scholau.com";

export const termsSections: PolicySection[] = [
  {
    "id": "acceptance-of-these-terms",
    "title": "1. Acceptance of these terms",
    "paragraphs": [
      "By creating an account or using ScholAU, you agree to these terms. If you do not agree, please stop using the service. Our Privacy Policy provides further information about personal data and your choices. Accepting these terms does not give consent for unrelated uses of your information."
    ]
  },
  {
    "id": "your-account",
    "title": "2. Your account",
    "paragraphs": [
      "Provide accurate account and academic details, use an email address you control and keep your sign-in details secure. Do not share or sell your account, impersonate another person or access information you are not authorised to view. Contact info@scholau.com if you suspect unauthorised access.",
      "Some features require email verification, a matching academic profile or an approved role. Lecturer access is subject to review. You must have the authority and any permission required to use the service and submit information or materials."
    ]
  },
  {
    "id": "learning-on-scholau",
    "title": "3. Learning on ScholAU",
    "paragraphs": [
      "ScholAU provides curriculum-based resources, lessons, practice questions, assessments, progress tracking and competitive learning activities. Available content depends on your academic profile, access permissions and published course material.",
      "ScholAU supports independent study. It does not replace official teaching, examinations or institutional advice. Materials may contain errors or differ from your current curriculum. Check important information against official course materials. We do not guarantee grades, admission or examination success. University names and course titles do not imply affiliation or endorsement."
    ]
  },
  {
    "id": "information-we-collect",
    "title": "4. Information we collect",
    "paragraphs": [
      "Account and profile information. Your email address, username, display name, optional profile photo, account preferences and records of acceptance of our terms. Our authentication provider manages sign-in credentials.",
      "Academic information. Your selected university, programme, level, semester and courses, so that the platform can organise relevant learning content.",
      "Learning and competition activity. Lesson progress, quiz answers, attempts, scores, XP, streaks, rewards, battle invitations and results, and friend connections used by social features.",
      "Information you submit. Lecturer applications, teaching materials, support messages, feedback and reports, together with information needed to review or respond to them.",
      "Technical and preference information. Notification settings, push subscriptions when enabled, browser and device details, IP addresses and operational or security logs processed by our service providers. Cookies and browser storage support sign-in, preferences and caching.",
      "Google sign-in information. If you choose Google sign-in, we receive your account identifier, email address, name and profile picture through our authentication provider. We do not receive your Google password or request access to Gmail, Drive, calendars or contacts."
    ]
  },
  {
    "id": "why-we-collect-and-use-information",
    "title": "5. Why we collect and use information",
    "paragraphs": [
      "We use information to create and secure accounts, match learning resources to academic profiles, save progress, deliver assessments and feedback, run battles and rankings, and support social features.",
      "We also use it to review lecturer applications and submitted content, respond to support requests, deliver service notices and enabled notifications, investigate abuse, correct errors and meet applicable obligations.",
      "We use the appropriate basis for each activity, including providing the service, protecting its security, meeting obligations or obtaining consent where needed. Optional notifications require your permission. We do not sell personal information. We do not use Google account information for advertising or AI model training."
    ]
  },
  {
    "id": "information-visibility-and-service-providers",
    "title": "6. Information visibility and service providers",
    "paragraphs": [
      "Your username, display name, profile picture, XP and relevant competition results may be visible to other users through profiles, friendships, battles and rankings. Available leaderboard settings let you adjust leaderboard visibility, but do not remove your identity from friendships or battle history. Your email address is not a public leaderboard field.",
      "Approved lecturers and authorised administrators may access information needed for their assigned roles, course activities, support and account management.",
      "We use service providers to operate accounts, databases, hosting, storage, email and notifications. These include Supabase, Vercel and Cloudflare R2. Information may be processed outside your country. We may disclose information where required to meet obligations, address abuse or protect users and the service. Contact us for more information about data handling and safeguards."
    ]
  },
  {
    "id": "your-choices-security-and-account-deletion",
    "title": "7. Your choices, security and account deletion",
    "paragraphs": [
      "You can update available profile settings and manage notification and leaderboard preferences. You can also request access to, correction of, a copy of or deletion of your information, or raise concerns about its use, by emailing info@scholau.com. We may verify your identity before acting on a request.",
      "To request account deletion, use Profile > Settings > Security > Request account deletion, or email us. Deletion is support-assisted and is not immediate. We remove personal account and activity records and handle associated stored files. Shared teaching content and other users' records may remain without your personal attribution, subject to applicable rights and removal requests.",
      "We keep information for as long as needed to provide the service and handle security, disputes or other applicable obligations. Backup copies may remain temporarily until the provider's backup cycle expires. We use access controls and restricted administrative access, but no online service can guarantee complete security.",
      "You can manage cookies and site storage in your browser. Blocking essential storage may prevent features from working. Disconnecting Google sign-in stops future authorisation but does not delete your ScholAU account. Sign out when using shared devices."
    ]
  },
  {
    "id": "acceptable-use-and-fair-competition",
    "title": "8. Acceptable use and fair competition",
    "paragraphs": [
      "Use ScholAU lawfully and respectfully. Do not harass others, share private information without permission, upload malicious software, distribute unlawful content or disrupt the platform.",
      "Do not cheat, automate answers, manipulate XP or rankings, exploit vulnerabilities or bypass access controls. Follow your institution's academic-integrity rules, including restrictions during examinations. Report suspected errors, security issues and abuse to info@scholau.com.",
      "XP, streaks, badges and rankings are learning indicators, not official academic qualifications or cash rewards. Do not sell or trade accounts or rewards. We may investigate suspicious activity and correct mistaken or unfair results. Connectivity problems and incomplete battles can affect outcomes."
    ]
  },
  {
    "id": "content-and-intellectual-property",
    "title": "9. Content and intellectual property",
    "paragraphs": [
      "ScholAU and its content providers retain their rights in the platform, branding and learning materials. You may use content for personal study or authorised teaching. Do not redistribute restricted materials, sell access or claim another person's work as your own. Applicable rights and permitted uses remain available.",
      "You retain your rights in content you submit. You permit ScholAU to host, store, display and process that content as needed to provide, review and secure the service. Submit only material you have permission to share. This permission does not transfer ownership of your work to ScholAU.",
      "To report a copyright concern, email info@scholau.com with the content location, a description of your rights and your contact details."
    ]
  },
  {
    "id": "restrictions-and-account-closure",
    "title": "10. Restrictions and account closure",
    "paragraphs": [
      "We may remove content or restrict, suspend or close accounts to address violations of these terms, security threats or applicable obligations. Where appropriate, we will explain the reason and allow you to request a review through info@scholau.com. Urgent situations may require immediate action.",
      "You may stop using ScholAU at any time. Closing or deleting an account does not remove obligations or rights that arose before closure."
    ]
  },
  {
    "id": "availability-and-changes-to-the-service",
    "title": "11. Availability and changes to the service",
    "paragraphs": [
      "Features and content may change or become unavailable due to maintenance, connectivity or other operational needs. We do not guarantee uninterrupted access, compatibility with every device or content for every course. We will provide reasonable notice of significant changes where possible.",
      "Third-party websites and services have their own terms and privacy practices. Review those terms when using their services."
    ]
  },
  {
    "id": "paid-features",
    "title": "12. Paid features",
    "paragraphs": [
      "These terms do not create a payment or subscription obligation. If we offer paid features, the price, included benefits, billing arrangements, cancellation process and applicable refund conditions will be presented before purchase. A purchase requires your separate agreement to the displayed offer. Your mandatory consumer rights remain unaffected."
    ]
  },
  {
    "id": "responsibility",
    "title": "13. Responsibility",
    "paragraphs": [
      "We will take the care required of us in providing the service. To the extent permitted, we are not responsible for losses we could not reasonably foresee or events for which we are not legally responsible.",
      "Nothing in these terms excludes responsibility that cannot be excluded or limits rights and remedies that must remain available to you. You remain responsible for your conduct, the materials you submit and compliance with your institution's study and examination rules."
    ]
  },
  {
    "id": "updates-to-these-terms",
    "title": "14. Updates to these terms",
    "paragraphs": [
      "We may update these terms as the service develops. We will publish the revised terms with an updated effective date and give appropriate notice of material changes. Where renewed acceptance or consent is required, we will ask for it before applying the relevant change. You may stop using the service if you do not agree to revised terms."
    ]
  },
  {
    "id": "contact-and-concerns",
    "title": "15. Contact and concerns",
    "paragraphs": [
      "For account support, privacy requests, content concerns, complaints or questions about these terms, contact info@scholau.com. Please include enough detail for us to understand and investigate your request, and do not send passwords or unnecessary sensitive information.",
      "We will review concerns and work with you to resolve them. Contacting us does not prevent you from pursuing other remedies available to you."
    ]
  }
];
