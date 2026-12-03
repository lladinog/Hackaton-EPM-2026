export type Category = "Crítico" | "Regular" | "Bueno" | "Excelente";
export type RiskLevel = "Alto" | "Medio" | "Bajo";

export interface HouseholdRow {
  id: string;
  ice: number;
  category: Category;
  rank: number;
  physical: number;
  tariff: number;
  financial: number;
  weakest_subindex: string;
  prob_mora: number;
  risk_level: RiskLevel;
  main_driver: string;
  archetype: string;
  avg_monthly_kwh: number;
  observed_mora_rate: number;
  assigned_products?: string[];
  primary_channel?: string;
  expected_benefit_cop?: number;
  kwh_saved_month?: number;
  peak_kwh_saved_month?: number;
  capex_cop?: number;
}

export interface Cuts {
  critical_below: number;
  regular_below: number;
  good_below: number;
}

export interface ParkSummary {
  households: number;
  ice_mean: number;
  ice_median: number;
  ice_min: number;
  ice_max: number;
  avg_monthly_kwh: number;
  above_subsistence_households: number;
  by_category: { label: Category; count: number }[];
  by_risk: { label: RiskLevel; count: number }[];
  histogram: { from: number; to: number; count: number }[];
  cuts: Cuts;
  cutoff_date: string;
}

export interface ComponentItem {
  key: string;
  label: string;
  subindex: string;
  value: number;
  median: number;
  points: number;
  explanation: string;
}

export interface Payment {
  prob_mora: number;
  score: number;
  percentile: number;
  risk_level: RiskLevel;
  main_driver: string;
  observed_mora_rate: number;
  bills_with_outcome: number;
  prev_late_rate: number;
  has_late_interest: number;
  open_overdue_bills: number;
  prev_digital_rate: number | null;
  history_bills: number;
}

export interface HouseholdDetail {
  id: string;
  ice: number;
  category: Category;
  rank: number;
  households: number;
  subindices: { physical: number; tariff: number; financial: number };
  weakest_subindex: string;
  components: ComponentItem[];
  payment: Payment;
  profile: {
    archetype: string;
    confidence: number;
    is_outlier: boolean;
    avg_monthly_kwh: number;
    nilm: { key: string; label: string; kwh: number; share: number }[];
    traits: { key: string; label: string; value: number; median: number }[];
  };
  portfolio?: HouseholdPortfolio;
}

export interface HourlyProfile {
  id: string;
  hourly_kwh: number[];
  park_median_kwh: number[];
  baseload_hours: number[];
  peak_hours: number[];
}

export interface Bill {
  issue_date: string;
  due_date: string;
  payment_date: string | null;
  status: "A tiempo" | "Tarde" | "Vencida sin pagar" | "Por vencer";
  days_late: number | null;
  payment_value: number;
  billed_kwh: number;
  paid_via_digital: boolean;
}

export interface Scenario {
  baseload_cut: number;
  peak_cut: number;
  reactive_cut: number;
  on_time_bills: number;
}

export interface Snapshot {
  ice: number;
  category: Category;
  rank: number;
  physical: number;
  tariff: number;
  financial: number;
  prob_mora: number;
  risk_level: RiskLevel;
}

export interface SimulationResult {
  id: string;
  before: Snapshot;
  after: Snapshot;
  kwh_saved_month: number;
  consumption_change_pct: number;
  simulated_hourly_kwh: number[];
  components_after: ComponentItem[];
  notices: string[];
}

export interface Archetype {
  label: string;
  households: number;
  members: string[];
  traits: Record<string, number>;
  nilm_share: Record<string, number>;
  avg_monthly_kwh: number;
  ice_mean: number;
}

export interface ArchetypesResponse {
  archetypes: Archetype[];
  points: { id: string; archetype: string; pca_1: number; pca_2: number; is_outlier: boolean; ice: number }[];
  trait_labels: Record<string, string>;
  nilm_labels: Record<string, string>;
}

export interface Methodology {
  weights: { physical: number; tariff: number; financial: number };
  weights_scheme: string;
  cuts: Cuts;
  references: Record<string, { median: number; spread: number }>;
  component_labels: Record<string, string>;
  scorecard: { base_points: number; base_odds: number; pdo: number; factor: number; offset: number; high_risk_prob: number; low_risk_prob: number };
  payment_model: { features: string[]; coefficients: number[]; c_value: number; bills_used: number };
  simulation_limits: { max_cut: number; max_on_time_bills: number };
  metadata: { generated_at: string; cutoff_date: string; households: number };
}
export interface ChannelRank {
  channel: string;
  probability: number;
}

export interface PortfolioRecommendation {
  product_code: string;
  expected_benefit_cop: number;
  adoption_probability: number;
  recommended_channel: string;
  channel_ranking: ChannelRank[];
  rationale: string;
  call_script: string;
}

export interface HouseholdPortfolio {
  has_offer: boolean;
  assigned_products: string[];
  primary_channel: string;
  status_note: string;
  total_expected_benefit_cop: number;
  capex_cop: number;
  kwh_saved_month: number;
  peak_kwh_saved_month: number;
  reactive_relief_cop: number;
  recommendations: PortfolioRecommendation[];
}

export interface NinoStrategyResponse {
  kpis: {
    monitored_households: number;
    intervened_households: number;
    unintervened_households: number;
    base_consumption_kwh_month: number;
    kwh_saved_month: number;
    kwh_saved_pct: number;
    peak_kwh_saved_month: number;
    reactive_relief_cop_month: number;
    total_benefit_cop_month: number;
    total_benefit_cop_year: number;
    total_capex_cop: number;
    payback_months: number;
  };
  sensitivity_scenarios: {
    scenario: string;
    budget_cap_cop: number;
    capex_used_cop: number;
    households_intervened: number;
    expected_monthly_benefit_cop: number;
  }[];
  bootstrap_uncertainty: {
    metric: string;
    mean: number;
    se: number;
    ci_low: number;
    ci_high: number;
    rel_margin_pct: number;
  }[];
  scalability_context?: {
    sample_size: number;
    epm_antioquia_users: number;
    grupo_epm_total_users: number;
    theoretical_proportion_margin_pct: number;
    poc_statement: string;
  };
}