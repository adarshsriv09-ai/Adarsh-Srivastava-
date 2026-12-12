export interface SampleDatasetSpec {
  id: string;
  title: string;
  subtitle: string;
  fileName: string;
  rowsEstimate: string;
  csvContent: string;
}

function generateSaaSChurnCSV(): string {
  const headers = [
    'customer_id',
    'signup_date',
    'plan_tier',
    'billing_cycle',
    'monthly_spend_usd',
    'seats_purchased',
    'weekly_active_days',
    'support_tickets_90d',
    'nps_score',
    'contract_tenure_months',
    'auto_renew_enabled',
    'churned_90d',
  ];

  const tiers = ['Starter', 'Growth', 'Business', 'Enterprise'];
  const cycles = ['Monthly', 'Annual'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 120; i++) {
    const id = `CUST-${String(1000 + i)}`;
    const month = String(((i * 3) % 12) + 1).padStart(2, '0');
    const day = String(((i * 7) % 28) + 1).padStart(2, '0');
    const year = 2023 + (i % 3);
    const signup = `${year}-${month}-${day}`;
    const tier = tiers[i % tiers.length];
    const cycle = i % 3 === 0 ? cycles[1] : cycles[0];
    const baseSpend = tier === 'Starter' ? 49 : tier === 'Growth' ? 149 : tier === 'Business' ? 499 : 1450;
    const seats = tier === 'Starter' ? (i % 3) + 1 : tier === 'Growth' ? (i % 8) + 3 : (i % 25) + 10;
    const spend = i % 19 === 0 ? '' : (baseSpend + seats * 12 + ((i * 17) % 45)).toFixed(2);
    const activeDays = i % 15 === 0 ? '' : String((i * 5) % 8);
    const tickets = i % 11 === 0 ? String(9 + (i % 6)) : String(i % 4);
    const nps = i % 9 === 0 ? '' : String(Math.max(1, Math.min(10, 8 - (Number(tickets) > 4 ? 4 : 0) + (i % 3) - 1)));
    const tenure = String((i % 36) + 1);
    const autoRenew = cycle === 'Annual' ? 'true' : i % 4 === 0 ? 'false' : 'true';
    const churnRisk =
      (Number(tickets) >= 5 || autoRenew === 'false' || Number(activeDays || 3) <= 1) && cycle === 'Monthly'
        ? '1'
        : '0';

    rows.push(
      [id, signup, tier, cycle, spend, String(seats), activeDays, tickets, nps, tenure, autoRenew, churnRisk].join(',')
    );
  }
  // Intentional duplicate rows to test duplicate detection
  rows.push(rows[5]);
  rows.push(rows[12]);

  return rows.join('\n');
}

function generateEcommerceOrdersCSV(): string {
  const headers = [
    'order_id',
    'order_date',
    'region',
    'sales_channel',
    'product_category',
    'units_sold',
    'unit_price_usd',
    'discount_pct',
    'shipping_cost_usd',
    'delivery_days',
    'customer_rating',
    'returned_flag',
  ];

  const regions = ['Northeast', 'Midwest', 'West', 'Southeast', 'Southwest'];
  const channels = ['Web Store', 'Mobile App', 'Marketplace', 'B2B Portal'];
  const categories = ['Electronics', 'Home Office', 'Apparel', 'Accessories', 'Appliances'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 140; i++) {
    const orderId = `ORD-${90000 + i}`;
    const month = String(((i * 2) % 12) + 1).padStart(2, '0');
    const day = String(((i * 5) % 28) + 1).padStart(2, '0');
    const date = `2025-${month}-${day}`;
    const region = regions[i % regions.length];
    const channel = channels[i % channels.length];
    const category = categories[i % categories.length];
    const units = String((i % 7) + 1);
    const priceBase = category === 'Electronics' ? 320 : category === 'Appliances' ? 480 : category === 'Home Office' ? 190 : 58;
    const price = (priceBase + ((i * 13) % 75)).toFixed(2);
    const discount = i % 10 === 0 ? '' : String((i % 5) * 5);
    const shipping = i % 25 === 0 ? '89.50' : (6.5 + (i % 12) * 1.4).toFixed(2);
    const deliveryDays = i % 14 === 0 ? '' : String(2 + (i % 7));
    const rating = i % 8 === 0 ? '' : String(Math.max(1, Math.min(5, 5 - (Number(deliveryDays || 3) > 6 ? 2 : 0) - (i % 2))));
    const returned = Number(rating || 4) <= 2 || Number(deliveryDays || 3) >= 8 ? 'Yes' : 'No';

    rows.push(
      [orderId, date, region, channel, category, units, price, discount, shipping, deliveryDays, rating, returned].join(',')
    );
  }

  return rows.join('\n');
}

function generateEmployeeAttritionCSV(): string {
  const headers = [
    'employee_code',
    'department',
    'job_level',
    'years_at_company',
    'annual_salary_usd',
    'overtime_hours_monthly',
    'remote_work_pct',
    'last_promotion_years',
    'manager_feedback_notes',
    'engagement_score',
    'left_company',
  ];

  const depts = ['Engineering', 'Sales', 'Customer Success', 'Operations', 'Product'];
  const levels = ['L2', 'L3', 'L4', 'L5', 'Director'];
  const notes = [
    'Consistently exceeds sprint milestones and mentors junior peers across cross-functional initiatives.',
    'Strong client rapport and renewal execution; requested clearer career progression path during Q3 check-in.',
    'High workload during quarterly close; expressed concern over recurring weekend overtime hours.',
    'Reliable contributor on core infrastructure migrations with steady velocity over four quarters.',
    'Recently transitioned to hybrid schedule; seeking additional technical leadership opportunities.',
  ];

  const rows: string[] = [headers.join(',')];
  for (let i = 1; i <= 100; i++) {
    const code = `EMP-${400 + i}`;
    const dept = depts[i % depts.length];
    const level = levels[i % levels.length];
    const tenure = String(((i * 3) % 11) + 1);
    const salary = String(72000 + (i % 5) * 24000 + ((i * 750) % 15000));
    const overtime = i % 12 === 0 ? '' : String((i * 4) % 32);
    const remote = String(((i % 5) * 25));
    const promo = String(i % 6);
    const note = `"${notes[i % notes.length]}"`;
    const engagement = i % 16 === 0 ? '' : (2.4 + ((i * 7) % 26) / 10).toFixed(1);
    const left = Number(overtime || 0) >= 22 && Number(promo) >= 3 ? 'true' : 'false';

    rows.push([code, dept, level, tenure, salary, overtime, remote, promo, note, engagement, left].join(','));
  }

  return rows.join('\n');
}

export const SAMPLE_DATASETS: SampleDatasetSpec[] = [
  {
    id: 'saas-churn',
    title: 'SaaS Subscription & Churn',
    subtitle: 'Plan tiers, usage engagement, support load, and 90-day churn outcome',
    fileName: 'saas_customer_churn.csv',
    rowsEstimate: '122 rows · 12 cols',
    csvContent: generateSaaSChurnCSV(),
  },
  {
    id: 'ecommerce-orders',
    title: 'E-Commerce Order Fulfillment',
    subtitle: 'Channel revenue, shipping costs, delivery lag, ratings, and returns',
    fileName: 'ecommerce_orders_2025.csv',
    rowsEstimate: '140 rows · 12 cols',
    csvContent: generateEcommerceOrdersCSV(),
  },
  {
    id: 'hr-attrition',
    title: 'Workforce Retention & Reviews',
    subtitle: 'Compensation, overtime, promotion tenure, manager notes, and attrition',
    fileName: 'workforce_attrition.csv',
    rowsEstimate: '100 rows · 11 cols',
    csvContent: generateEmployeeAttritionCSV(),
  },
];
