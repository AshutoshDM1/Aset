import { Route, Routes } from 'react-router';
import Home from './pages/Home/Home';
import Dashboard from './pages/Dashboard/Dashboard';
import ErrorPage from './pages/ErrorPage/ErrorPage';
import SingleFolder from './pages/SingleFolder/SingleFolder';
import Shared from './pages/Shared/Shared';
import Recent from './pages/Recent/Recent';
import Starred from './pages/Starred/Starred';
import Trash from './pages/Trash/Trash';
import MyFiles from './pages/MyFiles/MyFiles';
import DashboardStats from './pages/Dashboard/DashboardStats';
import RequireDashboardAccess from './shared/auth/RequireDashboardAccess';
import FontChanger, {
  FontInitializer,
} from '@/components/ashutoshdm1/font-changer/FontChanger';
import SignInPage from './pages/SignIn/SignIn';
import PricingPage from './pages/Pricing/Pricing';
import BillingPage from './pages/Billing/Billing';
import DocsPage from './pages/Docs/Docs';
import { PricingDailog } from '@/shared/BillingDailog/PricingDailog';
import { BillingDailog } from '@/shared/BillingDailog/BillingDailog';
import { CustomR2Dialog } from '@/shared/Setting/Storage/CustomR2Dialog';

const FontStudio = import.meta.env.DEV
  ? { FontInitializer, FontChanger }
  : null;

function App() {
  return (
    <>
      <PricingDailog />
      <BillingDailog />
      <CustomR2Dialog />
      {FontStudio && (
        <>
          <FontStudio.FontInitializer />
          <FontStudio.FontChanger />
        </>
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/sign-in" element={<SignInPage />} />
        <Route element={<RequireDashboardAccess />}>
          <Route path="/dashboard" element={<Dashboard />}>
            <Route index element={<DashboardStats />} />
            <Route path="my-files" element={<MyFiles />} />
            <Route path="folder/:folderId" element={<SingleFolder />} />
            <Route path="shared" element={<Shared />} />
            <Route path="recent" element={<Recent />} />
            <Route path="starred" element={<Starred />} />
            <Route path="trash" element={<Trash />} />
            <Route path="*" element={<ErrorPage />} />
          </Route>
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/billing" element={<BillingPage />} />
        </Route>
        <Route path="*" element={<ErrorPage />} />
      </Routes>
    </>
  );
}

export default App;
