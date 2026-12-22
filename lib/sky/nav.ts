export type NavItem = {
  href: string;
  label: string;
  permission?: string;
};

export type NavGroup = {
  label: string;
  icon: string;
  permission?: string;
  items?: NavItem[];
  href?: string;
};

export const NAV: NavGroup[] = [
  { label: "Dashboard", icon: "LayoutDashboard", href: "/dashboard", permission: "dashboard.view" },
  {
    label: "Customer Service",
    icon: "Headset",
    items: [
      { href: "/leads", label: "Leads", permission: "leads.view" },
      { href: "/customers", label: "Customers", permission: "customers.view" },
      { href: "/orders", label: "Orders", permission: "orders.view" },
      { href: "/services", label: "Services & Pricing", permission: "services.view" },
      { href: "/follow-ups", label: "Customer Follow-ups", permission: "communications.manage" },
    ],
  },
  {
    label: "Design Room",
    icon: "PenTool",
    items: [
      { href: "/design", label: "Design Jobs", permission: "design.view" },
      { href: "/design/approvals", label: "Design Approvals", permission: "design.view" },
    ],
  },
  {
    label: "Production",
    icon: "Printer",
    items: [
      { href: "/production", label: "Production Orders", permission: "production.view" },
      { href: "/production/materials", label: "Material Usage", permission: "production.view" },
      { href: "/production/completed", label: "Completed Jobs", permission: "production.view" },
    ],
  },
  {
    label: "Store",
    icon: "Warehouse",
    items: [
      { href: "/store/incoming", label: "Incoming Orders", permission: "store.view" },
      { href: "/store/stored", label: "Stored Orders", permission: "store.view" },
      { href: "/store/shelves", label: "Shelves", permission: "store.view" },
      { href: "/store/fulfillment", label: "Pickup & Delivery", permission: "store.view" },
    ],
  },
  {
    label: "Finance",
    icon: "Wallet",
    items: [
      { href: "/finance/payments", label: "Customer Payments", permission: "payments.view" },
      { href: "/finance/balances", label: "Outstanding Balances", permission: "payments.view" },
      { href: "/finance/purchase-payments", label: "Purchase Payments", permission: "purchases.view" },
    ],
  },
  {
    label: "Purchases",
    icon: "ShoppingCart",
    items: [
      { href: "/purchases", label: "Purchases", permission: "purchases.view" },
      { href: "/suppliers", label: "Suppliers", permission: "purchases.view" },
    ],
  },
  {
    label: "Stock",
    icon: "Boxes",
    items: [
      { href: "/stock/items", label: "Items", permission: "stock.view" },
      { href: "/stock/categories", label: "Categories", permission: "stock.view" },
      { href: "/stock/units", label: "Units of Measurement", permission: "stock.view" },
      { href: "/stock/balances", label: "Stock Balances", permission: "stock.view" },
      { href: "/stock/receipts", label: "Stock Receipts", permission: "stock.view" },
      { href: "/stock/issues", label: "Stock Issues", permission: "stock.view" },
      { href: "/stock/returns", label: "Stock Returns", permission: "stock.view" },
      { href: "/stock/adjustments", label: "Stock Adjustments", permission: "stock.view" },
      { href: "/stock/bin-cards", label: "Bin Cards", permission: "stock.view" },
    ],
  },
  { label: "Reports", icon: "BarChart3", href: "/reports", permission: "reports.view" },
  {
    label: "Administration",
    icon: "Shield",
    items: [
      { href: "/admin/users", label: "Users", permission: "admin.users" },
      { href: "/admin/roles", label: "Roles & Permissions", permission: "admin.roles" },
      { href: "/admin/activity", label: "Activity Logs", permission: "admin.activity" },
    ],
  },
  { label: "Settings", icon: "Settings", href: "/settings", permission: "admin.settings" },
];
