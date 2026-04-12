import CycleMap from '@/components/CycleMap';
import RouteSidebar from '@/components/RouteSidebar';
import { useRouteStore } from '@/hooks/useRouteStore';

export default function Index() {
  const store = useRouteStore();
  const { route, pois, visiblePOIs, startPoint, endPoint, setRoute, setPois,
          setStartPoint, setEndPoint, togglePOI, handleMapClick } = store;

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <RouteSidebar
        route={route}
        pois={pois}
        visiblePOIs={visiblePOIs}
        startPoint={startPoint}
        endPoint={endPoint}
        setRoute={setRoute}
        setPois={setPois}
        setStartPoint={setStartPoint}
        setEndPoint={setEndPoint}
        togglePOI={togglePOI}
      />
      <div className="flex-1 relative">
        <CycleMap
          route={route}
          pois={pois}
          visiblePOIs={visiblePOIs}
          startPoint={startPoint}
          endPoint={endPoint}
          onMapClick={handleMapClick}
        />
      </div>
    </div>
  );
}
