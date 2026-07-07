import { lazy } from 'react';
import Login from './pages/Login';

// Lazy-loaded pages (code-split for smaller initial bundle)
const About = lazy(() => import('./pages/About'));
const Admin = lazy(() => import('./pages/Admin'));
const AdminPlans = lazy(() => import('./pages/AdminPlans'));
const AdminSubscriptions = lazy(() => import('./pages/AdminSubscriptions'));
const AdminTools = lazy(() => import('./pages/AdminTools'));
const Analytics = lazy(() => import('./pages/Analytics'));
const ArticleView = lazy(() => import('./pages/ArticleView'));
const CircleHub = lazy(() => import('./pages/CircleHub'));
const Community = lazy(() => import('./pages/Community'));
const Concierge = lazy(() => import('./pages/Concierge'));
const Console = lazy(() => import('./pages/Console'));
const EventCheckInAdmin = lazy(() => import('./pages/EventCheckInAdmin'));
const EventCheckInKiosk = lazy(() => import('./pages/EventCheckInKiosk'));
const EventDetail = lazy(() => import('./pages/EventDetail'));
const EventQRCodes = lazy(() => import('./pages/EventQRCodes'));
const Events = lazy(() => import('./pages/Events'));
const EventScanner = lazy(() => import('./pages/EventScanner'));
const Home = lazy(() => import('./pages/Home'));
const Journal = lazy(() => import('./pages/Journal'));
const MediaLibrary = lazy(() => import('./pages/MediaLibrary'));
const Memberships = lazy(() => import('./pages/Memberships'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Profile = lazy(() => import('./pages/Profile'));
const Roadmap = lazy(() => import('./pages/Roadmap'));
const Shop = lazy(() => import('./pages/Shop'));
const StaffAdmin = lazy(() => import('./pages/StaffAdmin'));
const StaffCheckIn = lazy(() => import('./pages/StaffCheckIn'));
const StaffChecklist = lazy(() => import('./pages/StaffChecklist'));
const StaffDashboard = lazy(() => import('./pages/StaffDashboard'));
const StaffDoorSales = lazy(() => import('./pages/StaffDoorSales'));
const StaffEvents = lazy(() => import('./pages/StaffEvents'));
const StaffManage = lazy(() => import('./pages/StaffManage'));
const StaffTonightList = lazy(() => import('./pages/StaffTonightList'));
const StaffSync = lazy(() => import('./pages/StaffSync'));
const StaffTasks = lazy(() => import('./pages/StaffTasks'));
const StaffMessages = lazy(() => import('./pages/StaffMessages'));
const SignIns = lazy(() => import('./pages/SignIns'));
const StaffPeople = lazy(() => import('./pages/StaffPeople'));
const StaffVendors = lazy(() => import('./pages/StaffVendors'));
const StaffVenues = lazy(() => import('./pages/StaffVenues'));
const StaffVolunteers = lazy(() => import('./pages/StaffVolunteers'));
const StaffVolunteerManagement = lazy(() => import('./pages/StaffVolunteerManagement'));
const VendorManagement = lazy(() => import('./pages/VendorManagement'));
const Checkout = lazy(() => import('./pages/Checkout'));
const IntegrationDashboard = lazy(() => import('./pages/IntegrationDashboard'));
const Marketplace = lazy(() => import('./pages/Marketplace'));
const MemberLookup = lazy(() => import('./pages/MemberLookup'));
const MemberProfile = lazy(() => import('./pages/MemberProfile'));
const Videos = lazy(() => import('./pages/Videos'));

import __Layout from './Layout.jsx';

export const PAGES = {
    "About": About,
    "Admin": Admin,
    "AdminPlans": AdminPlans,
    "AdminSubscriptions": AdminSubscriptions,
    "AdminTools": AdminTools,
    "Analytics": Analytics,
    "ArticleView": ArticleView,
    "CircleHub": CircleHub,
    "Community": Community,
    "Concierge": Concierge,
    "Console": Console,
    "EventCheckInAdmin": EventCheckInAdmin,
    "EventCheckInKiosk": EventCheckInKiosk,
    "EventDetail": EventDetail,
    "EventQRCodes": EventQRCodes,
    "Events": Events,
    "EventScanner": EventScanner,
    "Home": Home,
    "Journal": Journal,
    "Login": Login,
    "MediaLibrary": MediaLibrary,
    "Memberships": Memberships,
    "Notifications": Notifications,
    "Profile": Profile,
    "Roadmap": Roadmap,
    "Shop": Shop,
    "StaffAdmin": StaffAdmin,
    "StaffCheckIn": StaffCheckIn,
    "StaffChecklist": StaffChecklist,
    "StaffDashboard": StaffDashboard,
    "StaffDoorSales": StaffDoorSales,
    "StaffEvents": StaffEvents,
    "StaffManage": StaffManage,
    "StaffSync": StaffSync,
    "StaffTasks": StaffTasks,
    "StaffMessages": StaffMessages,
    "SignIns": SignIns,
    "StaffTonightList": StaffTonightList,
    "StaffPeople": StaffPeople,
    "StaffVendors": StaffVendors,
    "StaffVenues": StaffVenues,
    "StaffVolunteers": StaffVolunteers,
    "StaffVolunteerManagement": StaffVolunteerManagement,
    "VendorManagement": VendorManagement,
    "Checkout": Checkout,
    "IntegrationDashboard": IntegrationDashboard,
    "Marketplace": Marketplace,
    "MemberLookup": MemberLookup,
    "MemberProfile": MemberProfile,
    "Videos": Videos,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};