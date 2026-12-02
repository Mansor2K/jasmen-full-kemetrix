import { useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { useUser as useAuthUser } from "../features/authentication/useUser";
import { getEngineToken } from "../services/apiAdmins";
import Button from "./Button";

function UserPersonalData({ user, id, state }) {
  const [t] = useTranslation();
  const { hasPermission } = useAuthUser();
  const [engineInfo, setEngineInfo] = useState(null);
  const [loadingEngine, setLoadingEngine] = useState(false);
  const canSeeEngine = hasPermission("engine:token");

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(String(value));
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed");
    }
  };

  const loadEngineToken = async () => {
    if (!id) return;
    setLoadingEngine(true);
    try {
      const data = await getEngineToken(id);
      setEngineInfo(data);
      toast.success("Engine token loaded");
    } catch (err) {
      toast.error(err?.response?.data?.error || "Cannot load engine token");
    } finally {
      setLoadingEngine(false);
    }
  };

  return (
    <div className="surface-card flex min-h-[380px] flex-col gap-[10px] p-[10px]">
      {canSeeEngine && (
        <>
          <p className="flex flex-wrap items-center justify-between gap-2 bg-primary p-[8px]">
            <span>
              {t("general.id")}: {id}
            </span>
            <Button
              type="button"
              onClick={() => copyText(id, "User ID")}
              className="!px-2 !py-1 text-xs"
            >
              Copy ID
            </Button>
          </p>

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={loadEngineToken} disabled={loadingEngine}>
              {loadingEngine ? "Loading..." : "Get engine token"}
            </Button>
            {engineInfo?.mqttTopic && (
              <Button
                type="button"
                onClick={() => copyText(engineInfo.mqttTopic, "MQTT topic")}
              >
                Copy MQTT topic
              </Button>
            )}
            {engineInfo?.engineToken && (
              <Button
                type="button"
                onClick={() => copyText(engineInfo.engineToken, "Engine token")}
              >
                Copy engine token
              </Button>
            )}
          </div>

          {engineInfo?.mqttTopic && (
            <p className="break-all bg-primary p-[8px] text-xs">
              MQTT: {engineInfo.mqttTopic}
            </p>
          )}
        </>
      )}

      <p className="flex items-center bg-primary p-[8px]">
        {t("general.name")}: {user?.userName}
      </p>

      <p className="flex items-center bg-primary p-[8px]">
        {t("general.email")}: {user?.email}
      </p>

      <p className="flex items-center bg-primary p-[8px]">
        {t("users.limit")}: {user?.limit}
      </p>

      <p className="flex items-center bg-primary p-[8px]">
        {t("users.mobile")}: {user?.mobile}
      </p>

      <p className="flex items-center bg-primary p-[8px]">
        {t("users.roomNumber")}: {user?.roomNumber}
      </p>

      {state != null ? (
        <p className="flex items-center bg-primary p-[8px]">
          {t("users.status")}:{" "}
          {state === true && (
            <span className="rounded-full bg-green-500 p-[5px] text-sm ltr:ml-[10px] rtl:mr-[10px]">
              {t("general.on")}
            </span>
          )}
          {state === false && (
            <span className="rounded-full bg-red-500 p-[5px] text-sm ltr:ml-[10px] rtl:mr-[10px]">
              {t("general.off")}
            </span>
          )}
        </p>
      ) : (
        <p className="flex items-center bg-primary p-[8px]">
          {t("users.status")}:{" "}
          {user?.status === true && (
            <span className="rounded-full bg-green-500 p-[5px] text-sm ltr:ml-[10px] rtl:mr-[10px]">
              {t("general.on")}
            </span>
          )}
          {user?.status === false && (
            <span className="rounded-full bg-red-500 p-[5px] text-sm ltr:ml-[10px] rtl:mr-[10px]">
              {t("general.off")}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

export default UserPersonalData;
