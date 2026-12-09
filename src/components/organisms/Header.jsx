import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, X, Search } from "lucide-react";
import NotificationModal from "../molecules/NotificationModal";
import ProfileModal from "../molecules/ProfileModal";
import { fetchUserProfile } from "../../api/profileApi";

const QUICK_NAV_ITEMS = [
  { label: "Dashboard", path: "/", keywords: "home overview sales stats" },
  { label: "Orders", path: "/orders", keywords: "transactions shipments" },
  { label: "Payments & Settlements", path: "/payments", keywords: "razorpay refund upi bank" },
  { label: "All Products", path: "/products", keywords: "inventory catalog stock" },
  { label: "Add Product", path: "/Addproducts", keywords: "new create product" },
  { label: "Categories", path: "/categories", keywords: "product groups" },
  { label: "Distribution Map", path: "/distribution-map", keywords: "india states region map" },
  { label: "Marketing & Coupons", path: "/marketing", keywords: "push notifications promo discounts" },
  { label: "Leads & Inquiries", path: "/leads", keywords: "contact bulk order" },
  { label: "Blogs", path: "/Blogs", keywords: "articles posts" },
  { label: "Page CMS", path: "/cms/pages", keywords: "about partnership content seo" },
  { label: "Settings", path: "/settings", keywords: "shipping upi wheel offers" },
  { label: "Profile", path: "/profile", keywords: "account password" },
];

export default function Header({ sidebarOpen, setSidebarOpen }) {
  const navigate = useNavigate();
  const [activeNotif, setActiveNotif] = useState(false);
  const [activeProfile, setActiveProfile] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [adminUser, setAdminUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    fetchUserProfile()
      .then((res) => {
        if (!mounted) return;
        const user = res.data?.user || res.data;
        if (user) setAdminUser(user);
      })
      .catch(() => {
        // Handled globally on 401; ignore transient profile fetch errors
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredNav = searchQuery.trim()
    ? QUICK_NAV_ITEMS.filter((item) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
        );
      })
    : [];

  const handleQuickJump = (path) => {
    navigate(path);
    setSearchQuery("");
    setSearchOpen(false);
  };

  const displayName = adminUser?.name?.split(" ")[0] || "Admin";

  return (
    <header className="bg-[#fafcf8] rounded-tl-[50px] rounded-tr-[50px] py-4 px-4 sm:px-6 md:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm relative">
      {/* Welcome text for desktop */}
      <div className="text-2xl hidden lg:block md:text-lg lg:text-3xl text-[#42427D]">
        <span className="font-medium me-1">Welcome,</span>
        <strong>{displayName}</strong>
      </div>

      {/* Search, Mobile Menu & Icons */}
      <div className="flex sm:flex-nowrap items-center gap-3">
        {/* Mobile Hamburger Menu Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden bg-[#F3F6FF] text-[#2E2E62] px-4 py-2 rounded-tl-[18px] h-12 rounded-tr-[5px] rounded-br-[18px] rounded-bl-[5px]"
          aria-label="Toggle navigation menu"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className="text-xl hidden md:block lg:hidden md:text-lg lg:text-2xl text-[#42427D] w-80">
          <span className="font-medium me-1">Welcome,</span>
          <strong>{displayName}</strong>
        </div>

        {/* Quick Navigation Search */}
        <div ref={searchRef} className="relative w-44 sm:w-52 md:w-64 ml-auto">
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filteredNav.length > 0) {
                e.preventDefault();
                handleQuickJump(filteredNav[0].path);
              } else if (e.key === "Escape") {
                setSearchOpen(false);
              }
            }}
            placeholder="Jump to page..."
            className="bg-[#80808024] text-[#0a2613] text-sm border border-transparent rounded-tl-[18px] h-11 rounded-tr-[5px] rounded-br-[18px] rounded-bl-[5px] px-4 py-2 w-full pr-10 focus:bg-white focus:border-emerald-500 focus:outline-none transition-colors duration-200"
          />
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-50 bg-white rounded-xl border border-gray-200 shadow-xl overflow-hidden py-1">
              {filteredNav.length === 0 ? (
                <p className="px-3 py-2 text-xs text-gray-400">No matching section</p>
              ) : (
                filteredNav.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleQuickJump(item.path)}
                    className="w-full text-left px-3.5 py-2 text-sm text-gray-700 hover:bg-emerald-50 hover:text-emerald-800 font-medium transition-colors"
                  >
                    {item.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Notification Button */}
        <button
          onClick={() => setActiveNotif(!activeNotif)}
          className="bg-gradient-to-r from-[#4ade80] to-[#16a34a] relative w-11 h-11 rounded-tl-[10px] rounded-tr-[5px] rounded-br-[10px] rounded-bl-[5px] flex items-center justify-center shrink-0"
          aria-pressed={activeNotif}
          aria-label="Notifications"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6 text-white"
            fill="none"
            viewBox="0 0 26 26"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {/* Profile Image */}
        <button
          type="button"
          className="w-10 h-10 bg-gray-300 rounded-tl-[10px] rounded-tr-[5px] rounded-br-[10px] rounded-bl-[5px] overflow-hidden cursor-pointer shrink-0"
          onClick={() => setActiveProfile(!activeProfile)}
          aria-label="Admin profile menu"
        >
          <img
            src="/admin-img.jpg"
            alt={adminUser?.name || "Admin"}
            className="w-full h-full object-cover"
          />
        </button>
      </div>

      {/* Modals */}
      <NotificationModal
        open={activeNotif}
        onClose={() => setActiveNotif(false)}
        onUnreadChange={setUnreadCount}
        onNavigate={(path) => {
          setActiveNotif(false);
          navigate(path);
        }}
      />
      <ProfileModal
        open={activeProfile}
        onClose={() => setActiveProfile(false)}
        adminUser={adminUser}
      />
    </header>
  );
}
