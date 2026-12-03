import {
  Users,
  Scale,
  DollarSign,
  ClipboardList,
  ShoppingCart,
  MapPin,
  GraduationCap,
  AlertTriangle,
  CheckCircle,
  Package,
  Truck,
  Clock,
  Sprout,
} from 'lucide-react';

function KpiCard({ label, value, sub, icon: Icon, color = '#245c3c' }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <Icon size={20} color={color} />
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

export default function TabKpis({ tab, data }) {
  if (tab === 'console' || tab === 'import') return null;

  const farmers = data.farmers || [];
  const purchases = data.purchases || [];
  const mappings = data.mappings || [];
  const trainings = data.trainings || [];
  const surveys = data.surveys || [];
  const processing = data.processing || [];
  const inputs = data.inputSupplies || [];

  if (tab === 'overview') {
    return (
      <div className="kpi-grid">
        <KpiCard label="Registered Farmers" value={data.analytics.totalFarmers} sub={`${data.analytics.totalMappings} GPS mapped farms`} icon={Users} color="#245c3c" />
        <KpiCard label="Produce Purchased" value={`${Number(data.analytics.totalWeightKg || 0).toFixed(1)} kg`} sub={`Across ${data.analytics.totalPurchases} transactions`} icon={Scale} color="#1565c0" />
        <KpiCard label="Total Payouts" value={`$${Number(data.analytics.totalSpentUsd || 0).toFixed(2)}`} sub="Paid to field farmers" icon={DollarSign} color="#16a34a" />
        <KpiCard label="Inputs & Training" value={inputs.length + trainings.length} sub={`${inputs.length} input supplies • ${trainings.length} trainings`} icon={Sprout} color="#047857" />
      </div>
    );
  }

  if (tab === 'inputs') {
    const totalVal = inputs.reduce((s, i) => s + Number(i.total_value || 0), 0);
    const uniqueFarmers = new Set(inputs.map((i) => i.farmer_code).filter(Boolean)).size;
    const credits = inputs.filter((i) => i.supply_type === 'Credit').length;
    return (
      <div className="kpi-grid">
        <KpiCard label="Total Input Supplies" value={inputs.length} sub="Distributions recorded" icon={Sprout} color="#047857" />
        <KpiCard label="Farmers Supplied" value={uniqueFarmers} sub="Unique farmers supported" icon={Users} color="#245c3c" />
        <KpiCard label="Total Input Value" value={`$${totalVal.toFixed(2)}`} sub="Estimated cost distributed" icon={DollarSign} color="#1565c0" />
        <KpiCard label="Grants vs Credit" value={`${inputs.length - credits} / ${credits}`} sub="Free Grants vs Recoverable Credit" icon={CheckCircle} color="#d97706" />
      </div>
    );
  }

  if (tab === 'farmers') {
    const male = farmers.filter((f) => (f.gender || 'Male') === 'Male').length;
    const female = farmers.filter((f) => f.gender === 'Female').length;
    const organic = farmers.filter((f) => f.farmer_type === 'Organic').length;
    const banked = farmers.filter((f) => f.has_bank_details).length;
    return (
      <div className="kpi-grid">
        <KpiCard label="Total Farmers" value={farmers.length} sub="Registered in field" icon={Users} color="#245c3c" />
        <KpiCard label="Gender Split" value={`${male} M / ${female} F`} sub="Male vs Female farmers" icon={Users} color="#1d63b8" />
        <KpiCard label="Organic Farmers" value={organic} sub={`${farmers.length ? Math.round((organic / farmers.length) * 100) : 0}% of total`} icon={CheckCircle} color="#16a34a" />
        <KpiCard label="With Bank Details" value={banked} sub={`${farmers.length - banked} without bank`} icon={DollarSign} color="#d97706" />
      </div>
    );
  }

  if (tab === 'buying') {
    const totalKg = Number(data.analytics.totalWeightKg || 0);
    const totalUsd = Number(data.analytics.totalSpentUsd || 0);
    const avgPrice = totalKg > 0 ? totalUsd / totalKg : 0;
    return (
      <div className="kpi-grid">
        <KpiCard label="Total Purchases" value={purchases.length} sub="Recorded buying batches" icon={ShoppingCart} color="#245c3c" />
        <KpiCard label="Total Weight Bought" value={`${totalKg.toFixed(1)} kg`} sub="All crops combined" icon={Scale} color="#1565c0" />
        <KpiCard label="Total Payouts" value={`$${totalUsd.toFixed(2)}`} sub="Paid to farmers" icon={DollarSign} color="#16a34a" />
        <KpiCard label="Average Price / kg" value={`$${avgPrice.toFixed(2)}`} sub="Weighted average rate" icon={DollarSign} color="#963718" />
      </div>
    );
  }

  if (tab === 'mapping') {
    const totalPoints = mappings.reduce((s, m) => s + Number(m.point_count || 0), 0);
    const uniqueMappedFarmers = new Set(mappings.map((m) => m.farmer_code)).size;
    const pctMapped = farmers.length > 0 ? Math.round((uniqueMappedFarmers / farmers.length) * 100) : 0;
    const citiesCount = new Set(mappings.map((m) => m.resolved_city || m.city).filter(Boolean)).size;
    return (
      <div className="kpi-grid">
        <KpiCard label="Mapped Farms" value={mappings.length} sub="GPS boundaries saved" icon={MapPin} color="#1565c0" />
        <KpiCard label="Total GPS Points" value={totalPoints} sub="Boundary coordinates logged" icon={CheckCircle} color="#245c3c" />
        <KpiCard label="Farmers Covered" value={`${pctMapped}%`} sub={`${uniqueMappedFarmers} of ${farmers.length} farmers`} icon={Users} color="#16a34a" />
        <KpiCard label="Districts Mapped" value={citiesCount} sub="Active mapping cities" icon={MapPin} color="#d97706" />
      </div>
    );
  }

  if (tab === 'training') {
    const uniqueTopics = new Set(trainings.map((t) => t.topic).filter(Boolean)).size;
    const uniqueTrainedFarmers = new Set(trainings.map((t) => t.farmer_code).filter(Boolean)).size;
    const uniqueTrainers = new Set(trainings.map((t) => t.trainer_name).filter(Boolean)).size;
    return (
      <div className="kpi-grid">
        <KpiCard label="Training Sessions" value={trainings.length} sub="Total farmer records" icon={GraduationCap} color="#5e35b1" />
        <KpiCard label="Farmers Trained" value={uniqueTrainedFarmers} sub="Unique farmers reached" icon={Users} color="#245c3c" />
        <KpiCard label="Topics Taught" value={uniqueTopics} sub="From HQ curriculum" icon={CheckCircle} color="#1565c0" />
        <KpiCard label="Active Trainers" value={uniqueTrainers} sub="Field officers conducting sessions" icon={GraduationCap} color="#d97706" />
      </div>
    );
  }

  if (tab === 'surveys') {
    const highPest = surveys.filter((s) => s.pest_pressure === 'High').length;
    const lowNonePest = surveys.filter((s) => s.pest_pressure !== 'High').length;
    const surveyTypes = new Set(surveys.map((s) => s.survey_title).filter(Boolean)).size;
    return (
      <div className="kpi-grid">
        <KpiCard label="Surveys Completed" value={surveys.length} sub="Synced from field" icon={ClipboardList} color="#963718" />
        <KpiCard label="High Pest Alerts" value={highPest} sub="Farms needing attention" icon={AlertTriangle} color="#dc2626" />
        <KpiCard label="Healthy / Low Pest" value={lowNonePest} sub="Normal crop condition" icon={CheckCircle} color="#16a34a" />
        <KpiCard label="Survey Campaigns" value={surveyTypes} sub="Distinct HQ surveys used" icon={ClipboardList} color="#1565c0" />
      </div>
    );
  }

  if (tab === 'processing') {
    const dispatched = processing.filter((p) => p.dispatch_gmb).length;
    const inProgress = processing.length - dispatched;
    const totalOutput = processing.reduce((s, p) => s + Number(p.package_weight_kg || 0), 0);
    return (
      <div className="kpi-grid">
        <KpiCard label="Total Batches" value={processing.length} sub="In processing pipeline" icon={Package} color="#245c3c" />
        <KpiCard label="Dispatched to GMB" value={dispatched} sub="Completed & delivered" icon={Truck} color="#16a34a" />
        <KpiCard label="In Progress" value={inProgress} sub="Milling / grading / packaging" icon={Clock} color="#d97706" />
        <KpiCard label="Total Packaged Output" value={`${totalOutput.toFixed(1)}`} sub="Combined packaged units/kg" icon={Scale} color="#1565c0" />
      </div>
    );
  }

  return null;
}