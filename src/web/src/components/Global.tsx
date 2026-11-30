import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import { parseCookies } from "nookies";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FcCamera, FcKey, FcSettings, FcViewDetails } from "react-icons/fc";
import { IoMdClose } from "react-icons/io";
import { toast } from "react-toastify";
import type { SettingsRequest } from "~/api/models/common";
import { ReferralLinkUsageStatus } from "~/api/models/referrals";
import type { UserProfile } from "~/api/models/user";
import { ReferralParticipationRole } from "~/api/models/user";
import { getOrganisationById } from "~/api/services/organisations";
import {
  getSettings,
  getUserProfile,
  updateSettings,
} from "~/api/services/user";
import { useRefereeReferrals } from "~/hooks/useRefereeReferrals";
import analytics from "~/lib/analytics";
import { handleUserSignIn, handleUserSignOut } from "~/lib/authUtils";
import {
  COOKIE_KEYCLOAK_SESSION,
  ROLE_ADMIN,
  ROLE_ORG_ADMIN,
  SETTING_USER_RUM_CONSENT,
  SETTING_USER_SETTINGS_CONFIGURED,
} from "~/lib/constants";
import { initializeDatadog, setRumSoftEnabled } from "~/lib/datadog";
import {
  RoleView,
  activeNavigationRoleViewAtom,
  currentLanguageAtom,
  currentOrganisationIdAtom,
  currentOrganisationInactiveAtom,
  currentOrganisationLogoAtom,
  firstActionableRefereeReferralUrlAtom,
  hasDismissedRefereeWelcomeModalAtom,
  hasShownRefereePendingToastAtom,
  hasSkippedSettingsDialogAtom,
  rumConsentAtom,
  screenWidthAtom,
  userProfileAtom,
} from "~/lib/store";
import { onProfileChanged } from "~/lib/profileChannel";
import { fetchClientEnv } from "~/lib/utils";
import {
  isUserProfileCompleted,
  isUserSettingsConfigured,
} from "~/lib/utils/profile";
import CustomModal from "./Common/CustomModal";
import Suspense from "./Common/Suspense";
import SettingsForm from "./Settings/SettingsForm";
import { SignInButton } from "./SignInButton";
import {
  UserProfileFilterOptions,
  UserProfileForm,
} from "./User/UserProfileForm";

// * GLOBAL APP CONCERNS
// * needs to be done here as jotai atoms are not available in _app.tsx
export const Global: React.FC = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const userProfile = useAtomValue(userProfileAtom);
  const setUserProfile = useSetAtom(userProfileAtom);
  const setActiveNavigationRoleViewAtom = useSetAtom(
    activeNavigationRoleViewAtom,
  );
  const currentOrganisationIdValue = useAtomValue(currentOrganisationIdAtom);
  const setCurrentOrganisationIdAtom = useSetAtom(currentOrganisationIdAtom);
  const setCurrentOrganisationLogoAtom = useSetAtom(
    currentOrganisationLogoAtom,
  );
  const setCurrentOrganisationInactiveAtom = useSetAtom(
    currentOrganisationInactiveAtom,
  );
  const setFirstActionableRefereeReferralUrl = useSetAtom(
    firstActionableRefereeReferralUrlAtom,
  );

  const [hasShownRefereePendingToast, setHasShownRefereePendingToast] = useAtom(
    hasShownRefereePendingToastAtom,
  );
  const setHasDismissedRefereeWelcomeModal = useSetAtom(
    hasDismissedRefereeWelcomeModalAtom,
  );
  const [hasSkippedSettingsDialog, setHasSkippedSettingsDialog] = useAtom(
    hasSkippedSettingsDialogAtom,
  );
  const setScreenWidthAtom = useSetAtom(screenWidthAtom);

  const [loginDialogVisible, setLoginDialogVisible] = useState(false);
  const [updateProfileDialogVisible, setUpdateProfileDialogVisible] =
    useState(false);
  const [settingsDialogVisible, setSettingsDialogVisible] = useState(false);
  const [photoUploadDialogVisible, setPhotoUploadDialogVisible] =
    useState(false);
  const [rumConsentDialogVisible, setRumConsentDialogVisible] = useState(false);
  const [referralsEnabled, setReferralsEnabled] = useState(false);
  const [referralsFlagResolved, setReferralsFlagResolved] = useState(false);

  const [rumConsent, setRumConsent] = useAtom(rumConsentAtom);

  const rumConsentMigrationInFlightRef = useRef(false);
  const postLoginChecksTriggeredRef = useRef(false);

  const routePathRef = useRef<string>("");

  const [loginMessage, setLoginMessage] = useState("");
  const currentLanguage = useAtomValue(currentLanguageAtom);

  const anyBlockingModalOpen =
    loginDialogVisible || updateProfileDialogVisible || settingsDialogVisible;
  // || photoUploadDialogVisible; // photo upload dialog disabled

  useEffect(() => {
    let isMounted = true;

    // Runtime client env lets the same image keep referrals enabled in stage and disabled in prod.
    const loadReferralSetting = async () => {
      const clientEnv = await fetchClientEnv();
      if (!isMounted) return;
      setReferralsEnabled(clientEnv.NEXT_PUBLIC_REFERRALS_ENABLED === "true");
      setReferralsFlagResolved(true);
    };

    loadReferralSetting();

    return () => {
      isMounted = false;
    };
  }, []);

  const {
    data: settingsData,
    isLoading: settingsIsLoading,
    error: settingsError,
  } = useQuery({
    queryKey: ["user", "settings"],
    queryFn: async () => await getSettings(),
    enabled: settingsDialogVisible,
  });

  // TODO: this query needs to refresh when the user profile is completed on /referrals/claim/[programId] page (inline)
  // Check if user is a referee (has claimed links)
  const isReferee = useMemo(
    () =>
      referralsEnabled &&
      (userProfile?.referral?.roles?.some(
        (role) =>
          role === ReferralParticipationRole.Referee || role === "Referee",
      ) ??
        false),
    [referralsEnabled, userProfile],
  );

  const shouldWaitForRefereeReferralData =
    referralsFlagResolved && referralsEnabled && isReferee;

  // Feature flag: disable the referee referral query when referrals are turned off.
  const { data: refereeLinkUsages, isFetching: refereeLinkUsagesFetching } =
    useRefereeReferrals({
      pageSize: 5,
      statuses: [
        ReferralLinkUsageStatus.Initiated,
        ReferralLinkUsageStatus.Pending,
      ],
      enabled:
        referralsFlagResolved &&
        referralsEnabled &&
        session !== null &&
        isReferee,
      keepPreviousData: true,
    });

  const actionableRefereeReferral = useMemo(() => {
    if (!referralsFlagResolved || !referralsEnabled) {
      return null;
    }

    const items = refereeLinkUsages?.items;
    if (!items?.length) return null;

    const statusPriority = {
      Initiated: 0,
      Pending: 1,
    } as const;

    console.debug("Referee referral link usages:", items);

    const firstActionableItem = [...items]
      .filter(
        (item) =>
          Boolean(item.programId) &&
          Boolean(item.linkId) &&
          (item.status === "Initiated" || item.status === "Pending"),
      )
      .sort(
        (left, right) =>
          statusPriority[left.status as keyof typeof statusPriority] -
          statusPriority[right.status as keyof typeof statusPriority],
      )[0];

    console.debug("firstActionableItem:", firstActionableItem);

    if (!firstActionableItem) return null;

    return {
      status: firstActionableItem.status,
      url:
        firstActionableItem.status === "Initiated"
          ? `/referrals/claim/${firstActionableItem.programId}?linkId=${firstActionableItem.linkId}`
          : `/referrals/progress/${firstActionableItem.programId}`,
    };
  }, [referralsEnabled, referralsFlagResolved, refereeLinkUsages?.items]);

  // Feature flag: clear the quick-link target completely when referrals are disabled.
  useEffect(() => {
    if (!referralsFlagResolved) {
      return;
    }

    if (!referralsEnabled) {
      setFirstActionableRefereeReferralUrl(null);
      return;
    }

    if (actionableRefereeReferral?.url) {
      setFirstActionableRefereeReferralUrl(actionableRefereeReferral.url);
      return;
    }

    setFirstActionableRefereeReferralUrl(null);
  }, [
    actionableRefereeReferral,
    referralsEnabled,
    referralsFlagResolved,
    setFirstActionableRefereeReferralUrl,
  ]);

  const dbRumConsent = useMemo((): boolean | null => {
    const items = userProfile?.settings?.items;
    if (!items) return null;

    const item = items.find((x) => x.key === SETTING_USER_RUM_CONSENT);
    if (item?.value === true) return true;
    if (item?.value === false) return false;
    return null;
  }, [userProfile]);

  const initializeRumIfConsented = useCallback(async () => {
    try {
      setRumSoftEnabled(true);
      if (process.env.NODE_ENV === "development") {
        console.debug("[RUM Consent] Initializing DataDog RUM");
      }
      await initializeDatadog();
    } catch (error) {
      console.error("[RUM Consent] Failed to initialize DataDog:", error);
    }
  }, []);

  const disableRumIfNotConsented = useCallback(() => {
    try {
      // Soft-disable: we don't rely on SDK consent/session APIs.
      // This only gates our own wrapper emissions.
      setRumSoftEnabled(false);
    } catch (error) {
      console.error("[RUM Consent] Failed to disable DataDog:", error);
    }
  }, []);

  const mergeSettingsIntoUserProfile = useCallback(
    (
      base: UserProfile | null | undefined,
      updated: UserProfile,
    ): UserProfile => {
      if (!base) return updated;
      return {
        ...base,
        settings: updated.settings ?? base.settings,
      };
    },
    [],
  );

  const migrateLocalRumConsentToDb = useCallback(
    async (consent: boolean, baseProfile?: UserProfile | null) => {
      if (rumConsentMigrationInFlightRef.current) return;
      rumConsentMigrationInFlightRef.current = true;

      try {
        if (process.env.NODE_ENV === "development") {
          console.debug(
            "[RUM Consent] Migrating local consent to DB:",
            consent,
          );
        }
        const updatedProfile = await updateSettings({
          settings: {
            [SETTING_USER_RUM_CONSENT]: consent,
          },
        });

        const mergedProfile = mergeSettingsIntoUserProfile(
          baseProfile ?? userProfile,
          updatedProfile,
        );
        setUserProfile(mergedProfile);
        setRumConsent(null);

        if (consent === true) {
          await initializeRumIfConsented();
        } else {
          disableRumIfNotConsented();
        }
      } catch (error) {
        console.error("[RUM Consent] Migration failed:", error);
      } finally {
        rumConsentMigrationInFlightRef.current = false;
      }
    },
    [
      userProfile,
      setUserProfile,
      setRumConsent,
      initializeRumIfConsented,
      disableRumIfNotConsented,
      mergeSettingsIntoUserProfile,
    ],
  );

  useEffect(() => {
    routePathRef.current = router.asPath;
  }, [router.asPath]);

  const showRefereeReferralReminder = useCallback(() => {
    if (sessionStatus !== "authenticated") {
      return;
    }

    if (!actionableRefereeReferral) {
      return;
    }

    if (hasShownRefereePendingToast) {
      return;
    }

    if (toast.isActive("referee-referral-reminder")) {
      return;
    }

    setHasShownRefereePendingToast(true);

    toast.info(
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">⭐</span>
          <strong>New to Yoma?</strong>
        </div>
        <div className="text-sm">
          Continue your referral programme to earn your reward.
        </div>
        <button
          onClick={() => {
            router.push(actionableRefereeReferral.url);
          }}
          className="btn bg-orange btn-sm mt-2 w-full text-white hover:brightness-110"
        >
          Open My Progress
        </button>
      </div>,
      {
        autoClose: false,
        closeButton: true,
        icon: false,
        toastId: "referee-referral-reminder",
        style: {
          backgroundColor: "#41204b",
          boxShadow:
            "0 20px 45px rgba(0, 0, 0, 0.45), 0 8px 20px rgba(0, 0, 0, 0.3)",
        },
      },
    );
  }, [
    actionableRefereeReferral,
    hasShownRefereePendingToast,
    router,
    sessionStatus,
    setHasShownRefereePendingToast,
  ]);

  //#region Functions
  //TODO: CAUTION! the purpose of this section is to perform necessary checks immediately after login to ensure the user has completed their profile.
  // `/referrals/claim/[programId].tsx` handles profile completion inline as part of the INITIATED state
  // Returns true when the checks were actually evaluated, false when they were deferred
  // (no profile yet, or the current page handles profile completion inline). Callers use
  // this to decide whether the one-time trigger has been consumed - see the effect below.
  const postLoginChecks = useCallback(
    (
      userProfile: UserProfile,
      options?: {
        skipSettings?: boolean;
        skipPhoto?: boolean;
      },
    ): boolean => {
      if (!userProfile) return false;

      const skipSettings = options?.skipSettings ?? false;
      //const skipPhoto = options?.skipPhoto ?? false;

      const currentPath = routePathRef.current;

      // Skip profile completion modals on these pages - handled inline there
      if (
        currentPath.includes("/user/profile") ||
        currentPath.includes("/user/settings") ||
        currentPath.includes("/referrals/claim") ||
        currentPath.includes("/referrals/progress")
      ) {
        return false;
      }

      if (!isUserProfileCompleted(userProfile)) {
        // show update profile dialog
        setUpdateProfileDialogVisible(true);
      } else if (
        !skipSettings &&
        !hasSkippedSettingsDialog &&
        !isUserSettingsConfigured(userProfile)
      ) {
        // show settings dialog
        setSettingsDialogVisible(true);
        // } else if (!skipPhoto && !hasUserPhoto(userProfile)) {
        //   // show photo upload dialog (disabled)
        //   setPhotoUploadDialogVisible(true);
      } else if (
        referralsFlagResolved &&
        referralsEnabled &&
        sessionStatus === "authenticated" &&
        actionableRefereeReferral &&
        !hasShownRefereePendingToast
      ) {
        // Queue after state updates so the toast only appears once any blocking modal has been fully closed.
        window.setTimeout(() => {
          showRefereeReferralReminder();
        }, 0);
      }

      return true;
    },
    [
      actionableRefereeReferral,
      hasShownRefereePendingToast,
      hasSkippedSettingsDialog,
      referralsEnabled,
      referralsFlagResolved,
      sessionStatus,
      setUpdateProfileDialogVisible,
      setSettingsDialogVisible,
      //setPhotoUploadDialogVisible,
      showRefereeReferralReminder,
    ],
  );
  //#endregion Functions

  //#region Event Handlers

  const handleRumConsentSubmit = useCallback(
    async (consent: boolean) => {
      if (process.env.NODE_ENV === "development") {
        console.debug("[RUM Consent] User selection:", consent);
      }
      setRumConsentDialogVisible(false);

      // Unauthenticated: persist locally
      if (!session) {
        setRumConsent(consent);
        if (consent) {
          await initializeRumIfConsented();
        } else {
          disableRumIfNotConsented();
        }
        return;
      }

      // Authenticated: persist to DB
      try {
        const updatedProfile = await updateSettings({
          settings: {
            [SETTING_USER_RUM_CONSENT]: consent,
          },
        });

        const mergedProfile = mergeSettingsIntoUserProfile(
          userProfile,
          updatedProfile,
        );
        setUserProfile(mergedProfile);

        // DB becomes source of truth
        if (rumConsent !== null) {
          if (process.env.NODE_ENV === "development") {
            console.debug("[RUM Consent] Clearing local consent after DB save");
          }
          setRumConsent(null);
        }

        if (consent) {
          await initializeRumIfConsented();
        } else {
          disableRumIfNotConsented();
        }
      } catch (error) {
        console.error("[RUM Consent] Failed to save consent:", error);
        toast.error(
          "Something went wrong saving your preference. Please try again.",
        );
        setRumConsentDialogVisible(true);
      }
    },
    [
      session,
      rumConsent,
      setRumConsent,
      setUserProfile,
      userProfile,
      initializeRumIfConsented,
      disableRumIfNotConsented,
      mergeSettingsIntoUserProfile,
    ],
  );

  // 🔔 REFEREE DATA LOADED CHECK
  useEffect(() => {
    if (!referralsFlagResolved) {
      return;
    }

    if (
      userProfile &&
      !(shouldWaitForRefereeReferralData && refereeLinkUsagesFetching) &&
      !postLoginChecksTriggeredRef.current
    ) {
      // Only consume the one-time trigger once the checks have actually run. Pages that
      // handle profile completion inline defer them, and re-running on route change means
      // an incomplete user still gets prompted as soon as they navigate away from one.
      if (postLoginChecks(userProfile)) {
        postLoginChecksTriggeredRef.current = true;
      }
    }
  }, [
    postLoginChecks,
    referralsFlagResolved,
    refereeLinkUsagesFetching,
    shouldWaitForRefereeReferralData,
    userProfile,
    // routePathRef is updated by an effect declared above this one, so it is already
    // current by the time this runs for the new route
    router.asPath,
  ]);

  // Reset one-time checks on logout
  useEffect(() => {
    if (sessionStatus === "unauthenticated") {
      toast.dismiss("referee-referral-reminder");
      postLoginChecksTriggeredRef.current = false;
      setHasShownRefereePendingToast(false);
      setHasDismissedRefereeWelcomeModal(false);
      setHasSkippedSettingsDialog(false);
      setFirstActionableRefereeReferralUrl(null);
    }
  }, [
    sessionStatus,
    setHasDismissedRefereeWelcomeModal,
    setHasShownRefereePendingToast,
    setHasSkippedSettingsDialog,
    setFirstActionableRefereeReferralUrl,
  ]);

  // 🎯 ANALYTICS: Session Management
  // Update analytics user context when session changes
  useEffect(() => {
    // Don't track user changes while session is still loading
    if (sessionStatus === "loading") return;

    analytics.setUser(session?.user || null);
  }, [session, sessionStatus]);

  // 🔔 ANOTHER TAB CHANGED THE PROFILE (a save on an opportunity page, a profile edit): refetch
  // into this tab's atom so its saved count and country follow without a reload. Failures are
  // left to the next full load — the tab that changed the profile already reported any error.
  useEffect(() => {
    if (!session) return;
    return onProfileChanged(() => {
      getUserProfile()
        .then(setUserProfile)
        .catch(() => undefined);
    });
  }, [session, setUserProfile]);

  // 🔔 POST LOG-IN
  // get user profile after log in & perform post login checks
  useEffect(() => {
    // TODO: disabled for now. need to fix issue with GA login event beging tracked twice
    if (sessionStatus === "loading") return;

    // check error
    if (session?.error) {
      setLoginMessage("There was an error signing in. Please log in again.");

      // 📊 ANALYTICS: Track session error with full details
      analytics.trackError(
        `Session error during login check: ${session.error}`,
        {
          errorType: "session_error",
          errorCode: session.error,
          sessionStatus: sessionStatus,
          hasUserProfile: !!userProfile,
          errorLocation: "post_login_check",
        },
      );

      console.error("Session error during login check:", {
        error: session.error,
        sessionStatus,
        hasUserProfile: !!userProfile,
        timestamp: new Date().toISOString(),
      });

      return;
    }

    // check existing session
    if (session) {
      // skip if userProfile already set
      if (userProfile) return;

      // get user profile
      getUserProfile()
        .then((res) => {
          // update atom
          setUserProfile(res);

          // Migration: if local consent exists and DB consent is null, write to DB
          const resDbConsent =
            res.settings?.items?.find((x) => x.key === SETTING_USER_RUM_CONSENT)
              ?.value ?? null;
          const normalizedResDbConsent =
            resDbConsent === true
              ? true
              : resDbConsent === false
                ? false
                : null;

          if (normalizedResDbConsent === null && rumConsent !== null) {
            migrateLocalRumConsentToDb(rumConsent, res);
          }
        })
        .catch((e) => {
          if (e.response?.status === 401) {
            // show dialog to login again
            setLoginMessage("Your session has expired. Please log in again.");
            setLoginDialogVisible(true);

            // Track authentication error
            analytics.trackError("Session expired", {
              errorType: "authentication",
              statusCode: 401,
            });
          } else {
            // show error toast
            toast.error(
              "Something went wrong logging in. Please try again later or contact us for help.",
            );

            // Track login error
            analytics.trackError(e, {
              errorType: "login_error",
              statusCode: e.response?.status,
            });
          }

          console.error(e);
        });
    }
    // check if external partner session exists i.e keycloak session cookie
    // if it does, perform the sign-in action (SSO)
    // this will redirect to keycloak, automatically sign the user in and redirect back to the app
    else {
      // User session clearing is automatically handled by analytics session management

      const cookies = parseCookies();
      const existingSessionCookieValue = cookies[COOKIE_KEYCLOAK_SESSION];

      // check for 'signInAgain' query parameter (user profile email/phone/password reset)
      const urlParams = new URLSearchParams(window.location.search);
      const signInAgain = urlParams.get("signInAgain");

      if (existingSessionCookieValue || signInAgain) {
        // log in with keycloak
        handleUserSignIn(currentLanguage);
      }
    }
  }, [
    session,
    sessionStatus,
    userProfile,
    currentLanguage,
    setUserProfile,
    postLoginChecks,
    rumConsent,
    setRumConsent,
    initializeRumIfConsented,
    migrateLocalRumConsentToDb,
  ]);

  // 🔔 RUM CONSENT CHECK (best-fit: only prompt when no other modal is open)
  useEffect(() => {
    if (sessionStatus === "loading") return;

    // Always initialize if consent is already true
    if (!session) {
      if (rumConsent === true) {
        initializeRumIfConsented();
      } else if (rumConsent === false) {
        disableRumIfNotConsented();
      }

      if (rumConsent === null && !anyBlockingModalOpen) {
        if (!rumConsentDialogVisible) {
          if (process.env.NODE_ENV === "development") {
            console.debug("[RUM Consent] Showing popup (unauthenticated)");
          }
          setRumConsentDialogVisible(true);
        }
      }

      return;
    }

    // Authenticated
    if (!userProfile) return;

    if (dbRumConsent === true) {
      initializeRumIfConsented();
      return;
    }

    if (dbRumConsent === false) {
      disableRumIfNotConsented();
      return;
    }

    // dbRumConsent is null: prompt only when not competing with other modals
    if (dbRumConsent === null && rumConsent !== null) {
      // If there's a local value and DB is null, migrate even if user is already logged in
      migrateLocalRumConsentToDb(rumConsent);
      return;
    }

    if (dbRumConsent === null && rumConsent === null && !anyBlockingModalOpen) {
      if (!rumConsentDialogVisible) {
        if (process.env.NODE_ENV === "development") {
          console.debug("[RUM Consent] Showing popup (authenticated)");
        }
        setRumConsentDialogVisible(true);
      }
    }
  }, [
    session,
    sessionStatus,
    userProfile,
    dbRumConsent,
    rumConsent,
    anyBlockingModalOpen,
    rumConsentDialogVisible,
    initializeRumIfConsented,
    disableRumIfNotConsented,
    migrateLocalRumConsentToDb,
  ]);

  // 🔔 VIEWPORT DETECTION
  // track the screen size for responsive elements
  useEffect(() => {
    function onResize() {
      setScreenWidthAtom(window.innerWidth);
    }
    onResize();
    window.addEventListener("resize", onResize);

    // 👇️ remove the event listener when component unmounts
    return () => window.removeEventListener("resize", onResize);
  }, [setScreenWidthAtom]);

  // 🔔 ROUTE CHANGE HANDLER
  // set the active navigation role view atom based on the route
  // this is used to determine which navigation items & profile image to show (for organisation admin pages)
  useEffect(() => {
    if (!session) {
      setActiveNavigationRoleViewAtom(RoleView.User);
      return;
    }

    // set the active navigation role view atom (based on roles)
    const isAdmin = session?.user?.roles.includes(ROLE_ADMIN);
    const isOrgAdmin = session?.user?.roles.includes(ROLE_ORG_ADMIN);

    setActiveNavigationRoleViewAtom(RoleView.User);

    // check for "current" organisation
    if (
      router.asPath.startsWith("/admin") ||
      router.asPath.startsWith("/organisations")
    ) {
      if (isAdmin) setActiveNavigationRoleViewAtom(RoleView.Admin);
      else if (isOrgAdmin) setActiveNavigationRoleViewAtom(RoleView.OrgAdmin);

      // override for registration page (no "current" organisation)
      if (router.asPath.startsWith("/organisations/register")) {
        return;
      }

      // check for "current" organisation page (contains organisation id in route)
      let matches = router.asPath.match(/\/organisations\/([a-z0-9-]{36})/);

      let orgId = null;

      if (matches && matches.length > 1) {
        orgId = matches[1];
      } else {
        // check for "current" organisation dashboard page (contains organisation ids in querystring)
        matches = router.asPath.match(
          /\/organisations\/dashboard\?organisations=([a-z0-9-]{36})/,
        );
        if (matches && matches.length > 1) {
          orgId = matches[1];
        }
      }
      if (orgId) {
        // override the active navigation role view if admin of the organisation
        if (session.user.adminsOf.includes(orgId)) {
          setActiveNavigationRoleViewAtom(RoleView.OrgAdmin);
        } else if (isAdmin) setActiveNavigationRoleViewAtom(RoleView.Admin);

        if (orgId != currentOrganisationIdValue) {
          // update atom (navbar items)
          setCurrentOrganisationIdAtom(orgId);

          // get the organisation logo, update atom (change user image to company logo)
          getOrganisationById(orgId).then((res) => {
            if (res.logoURL) setCurrentOrganisationLogoAtom(res.logoURL);
            else setCurrentOrganisationLogoAtom(null);

            setCurrentOrganisationInactiveAtom(res.status !== "Active");
          });
        }
      } else {
        setCurrentOrganisationIdAtom(null);
        setCurrentOrganisationLogoAtom(null);
        setCurrentOrganisationInactiveAtom(false);
      }
    }
  }, [
    router,
    session,
    setCurrentOrganisationIdAtom,
    setCurrentOrganisationLogoAtom,
    setActiveNavigationRoleViewAtom,
    setCurrentOrganisationInactiveAtom,
    currentOrganisationIdValue,
  ]);

  // 🔔 CHECK SESSION
  // show login dialog if session error
  useEffect(() => {
    if (session?.error) {
      // 📊 ANALYTICS: Track session error with comprehensive details
      const errorContext = {
        errorType: "session_validation_error",
        errorCode: session.error,
        sessionStatus: sessionStatus,
        hasUserProfile: !!userProfile,
        errorLocation: "session_validation_check",
        userAgent:
          typeof window !== "undefined" ? window.navigator.userAgent : null,
        currentRoute: router.asPath,
      };

      analytics.trackError(
        `Session validation error: ${session.error}`,
        errorContext,
      );

      console.error("Session validation error:", {
        error: session.error,
        context: errorContext,
        timestamp: new Date().toISOString(),
      });

      // show dialog to login again
      if (session?.error === "RefreshAccessTokenError") {
        setLoginMessage("Your session has expired. Please log in again.");
        setLoginDialogVisible(true);
      } else {
        setLoginMessage("There was an error logging in. Please try again.");
        setLoginDialogVisible(true);
      }

      console.error("session error: ", session?.error);
    }
  }, [
    session?.error,
    sessionStatus,
    userProfile,
    router.asPath,
    setLoginDialogVisible,
    setLoginMessage,
  ]);

  const handleSettingsSubmit = useCallback(
    async (updatedSettings: SettingsRequest) => {
      // ensure that the USER_SETTINGS_CONFIGURED is always set
      // this prevents the "please update your settings" popup from showing again (Global.tsx)
      updatedSettings.settings[SETTING_USER_SETTINGS_CONFIGURED] = true;

      // Soft-disable immediately if user toggles off.
      if (updatedSettings.settings?.[SETTING_USER_RUM_CONSENT] === false) {
        disableRumIfNotConsented();
      }

      try {
        // call api
        const updatedProfile = await updateSettings(updatedSettings);
        const mergedProfile = mergeSettingsIntoUserProfile(
          userProfile,
          updatedProfile,
        );
        setUserProfile(mergedProfile);

        // If user toggles on, initialize right after save.
        if (updatedSettings.settings?.[SETTING_USER_RUM_CONSENT] === true) {
          await initializeRumIfConsented();
        }

        // 📊 ANALYTICS: track user settings update
        analytics.trackEvent("settings_updated", {
          settingsKeys: Object.keys(updatedSettings.settings),
        });

        // invalidate query
        queryClient.invalidateQueries({
          queryKey: ["user", "settings"],
        });

        // hide popup
        setSettingsDialogVisible(false);

        // perform login checks (again)
        postLoginChecks(mergedProfile, { skipSettings: true });
      } catch (error) {
        // Track settings update error
        analytics.trackError(error as Error, {
          errorType: "settings_update_error",
        });
        throw error;
      }
    },
    [
      queryClient,
      setUserProfile,
      setSettingsDialogVisible,
      postLoginChecks,
      initializeRumIfConsented,
      disableRumIfNotConsented,
      userProfile,
      mergeSettingsIntoUserProfile,
    ],
  );

  //#endregion Event Handlers

  return (
    <>
      {/* RUM CONSENT DIALOG */}
      <CustomModal
        isOpen={rumConsentDialogVisible}
        shouldCloseOnOverlayClick={false}
        onRequestClose={() => {}}
        animationStyle="slide-bottom"
        className="modal-banner border-grayx top-auto right-2 bottom-2 left-2 h-auto w-auto rounded-3xl border shadow-xl md:right-auto md:bottom-2 md:left-1/2 md:w-[640px] md:-translate-x-1/2"
      >
        <div className="flex h-full flex-col">
          <div className="bg-purple flex flex-row items-center justify-end p-4">
            <button
              type="button"
              className="btn btn-circle bg-purple-shade btn-sm border-0 text-white shadow-none hover:opacity-80"
              onClick={() => handleRumConsentSubmit(false)}
            >
              <IoMdClose className="h-5 w-5"></IoMdClose>
            </button>
          </div>
          <div className="flex flex-col items-center justify-center gap-4 px-6 pt-4 pb-4 md:px-14">
            <div className="-mt-12 flex items-center justify-center rounded-full bg-white p-3 shadow-lg">
              <span className="text-lg">😊</span>
            </div>

            <div className="text-center text-lg font-semibold">
              Help us improve Yoma!
            </div>

            <div className="text-center text-xs leading-relaxed text-gray-700">
              We&apos;d like to monitor how the platform performs for you—things
              like page load times, errors, and what works smoothly. This helps
              us fix issues faster and build features that actually help you
              find opportunities. Your choice is saved and you can change it
              anytime in Settings.
            </div>

            <div className="flex w-full flex-row gap-3 md:gap-14">
              <button
                id="btnRumConsentNotNow" // e2e
                type="button"
                className="btn border-green text-green btn-outline btn-sm hover:bg-green flex-1 normal-case hover:text-white"
                onClick={() => handleRumConsentSubmit(false)}
              >
                Not Now
              </button>
              <button
                id="btnRumConsentAllow" // e2e
                type="button"
                className="btn btn-sm btn-success flex-1 text-white normal-case"
                onClick={() => handleRumConsentSubmit(true)}
              >
                Allow Monitoring
              </button>
            </div>
          </div>
        </div>
      </CustomModal>

      {/* UPDATE PROFILE DIALOG */}
      <CustomModal
        isOpen={updateProfileDialogVisible}
        shouldCloseOnOverlayClick={false}
        onRequestClose={() => {
          setUpdateProfileDialogVisible(false);
        }}
        className="md:max-h-[985px] md:w-[700px]"
      >
        <div
          id="dlgUpdateProfile"
          className="flex h-full flex-col gap-2 overflow-y-auto"
        >
          <div className="bg-theme flex h-16 flex-row p-8 shadow-lg"></div>
          <div className="flex flex-col items-center justify-center gap-4 px-6 pb-8 text-center md:px-12">
            <div className="border-purple-dark -mt-8 flex items-center justify-center rounded-full bg-white p-2 shadow-lg">
              <FcViewDetails className="size-8 md:size-10" />
            </div>

            <div className="flex flex-col gap-2">
              <h4 className="text-2xl font-semibold tracking-wide">
                Complete your profile
              </h4>
              <h5 className="text-sm font-semibold tracking-widest">
                Information about you
              </h5>
            </div>

            <p className="text-gray-dark text-sm">
              Please take a moment to update your profile to ensure your details
              are current. Your information will be used to issue credentials in
              your Yo-ID wallet.
            </p>

            <div className="w-full">
              <UserProfileForm
                userProfile={userProfile}
                onSubmit={async (updatedUserProfile) => {
                  // update atom with new profile data
                  setUserProfile(updatedUserProfile);

                  // invalidate userProfile query to ensure all components get fresh data
                  await queryClient.invalidateQueries({
                    queryKey: ["userProfile"],
                  });

                  // hide popup
                  setUpdateProfileDialogVisible(false);

                  // perform login checks (again)
                  postLoginChecks(updatedUserProfile);
                }}
                filterOptions={[
                  UserProfileFilterOptions.FIRSTNAME,
                  UserProfileFilterOptions.SURNAME,
                  UserProfileFilterOptions.COUNTRY,
                  UserProfileFilterOptions.GENDER,
                  UserProfileFilterOptions.DATEOFBIRTH,
                ]}
              />
            </div>
          </div>
        </div>
      </CustomModal>

      {/* SETTINGS DIALOG */}
      <CustomModal
        isOpen={settingsDialogVisible}
        shouldCloseOnOverlayClick={false}
        onRequestClose={() => {
          setSettingsDialogVisible(false);
        }}
        className="md:max-h-[890px] md:w-[700px]"
      >
        <div
          id="dlgSettings"
          className="flex h-full flex-col gap-2 overflow-y-auto"
        >
          <div className="bg-theme flex h-16 flex-row p-8 shadow-lg"></div>
          <div className="flex flex-col items-center justify-center gap-4 px-6 pb-8 md:px-12">
            <div className="border-purple-dark -mt-8 flex items-center justify-center rounded-full bg-white p-2 shadow-lg">
              <FcSettings className="size-8 md:size-10" />
            </div>

            <div className="flex flex-col gap-2 text-center">
              <h4 className="text-2xl font-semibold tracking-wide">
                Choose your settings
              </h4>
              <h5 className="text-sm font-semibold tracking-widest">
                Notifications and Privacy
              </h5>
            </div>

            <div className="w-full">
              <Suspense isLoading={settingsIsLoading} error={settingsError}>
                <SettingsForm
                  data={settingsData}
                  onSubmit={handleSettingsSubmit}
                />
              </Suspense>
            </div>

            {/* skip for now link */}
            <button
              id="btnSettingsSkip" // e2e
              type="button"
              className="hover:text-green text-sm text-black underline"
              onClick={() => {
                setHasSkippedSettingsDialog(true);
                setSettingsDialogVisible(false);
                postLoginChecks(userProfile!, { skipSettings: true });
              }}
            >
              Skip for now
            </button>
          </div>
        </div>
      </CustomModal>

      {/* UPLOAD PHOTO DIALOG (disabled) */}
      {false && (
        <CustomModal
          isOpen={photoUploadDialogVisible}
          shouldCloseOnOverlayClick={false}
          onRequestClose={() => {
            setPhotoUploadDialogVisible(false);
          }}
          className="md:max-h-[680px] md:w-[700px]"
        >
          <div className="flex h-full flex-col gap-2 overflow-y-auto">
            <div className="bg-theme flex h-16 flex-row p-8 shadow-lg"></div>
            <div className="flex flex-col items-center justify-center gap-4 px-6 pb-8 text-center md:px-12">
              <div className="border-purple-dark -mt-8 flex items-center justify-center rounded-full bg-white p-2 shadow-lg">
                <FcCamera className="size-8 md:size-10" />
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="text-2xl font-semibold tracking-wide">
                  Picture time!
                </h4>
                <h5 className="text-sm font-semibold tracking-widest">
                  Choose a profile picture
                </h5>
              </div>

              <div className="w-full">
                <UserProfileForm
                  userProfile={userProfile}
                  onSubmit={async (updatedUserProfile) => {
                    // update atom with new profile data (includes photo)
                    setUserProfile(updatedUserProfile);

                    // invalidate userProfile query to ensure all components get fresh data
                    await queryClient.invalidateQueries({
                      queryKey: ["userProfile"],
                    });

                    // hide popup
                    setPhotoUploadDialogVisible(false);

                    // Photo flow is the last blocker; do not reopen it when continuing checks.
                    postLoginChecks(updatedUserProfile, {
                      skipSettings: true,
                      skipPhoto: true,
                    });
                  }}
                  filterOptions={[UserProfileFilterOptions.LOGO]}
                />
              </div>

              {/* skip for now link */}
              <button
                type="button"
                className="hover:text-green text-sm text-black underline"
                onClick={() => {
                  setPhotoUploadDialogVisible(false);
                  postLoginChecks(userProfile!, {
                    skipSettings: true,
                    skipPhoto: true,
                  });
                }}
              >
                Skip for now
              </button>
            </div>
          </div>
        </CustomModal>
      )}

      {/* LOGIN AGAIN DIALOG */}
      <CustomModal
        isOpen={loginDialogVisible}
        shouldCloseOnOverlayClick={false}
        onRequestClose={() => {
          setLoginDialogVisible(false);
        }}
        className="md:max-h-[360px] md:w-[600px]"
      >
        <div
          id="dlgSessionExpired"
          className="flex h-full flex-col gap-2 overflow-y-auto pb-8"
        >
          <div className="bg-theme flex flex-row items-center justify-end p-4 shadow-lg">
            <button
              type="button"
              className="btn btn-circle btn-sm border bg-transparent text-white shadow-none hover:opacity-80"
              onClick={() => {
                setLoginDialogVisible(false);
                handleUserSignOut(false, false);
              }}
            >
              <IoMdClose className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col items-center justify-center gap-4 px-6 pb-8 text-center md:px-12">
            <div className="border-purple-dark -mt-8 flex items-center justify-center rounded-full bg-white p-2 shadow-lg">
              <FcKey className="size-8 md:size-10" />
            </div>

            <div className="flex flex-col gap-2 text-center">
              <div className="text-2xl font-semibold tracking-wide">
                Session Expired
              </div>
              <div className="text-md">{loginMessage}</div>
            </div>

            <div className="mt-4 flex grow gap-4">
              <SignInButton id="btnSignIn_sessionExpired" />
            </div>

            <button
              id="btnSessionExpiredStayLoggedOut" // e2e
              type="button"
              className="hover:text-green text-sm text-black underline"
              onClick={() => {
                setLoginDialogVisible(false);
                handleUserSignOut(false, false);
              }}
            >
              Stay logged out
            </button>
          </div>
        </div>
      </CustomModal>
    </>
  );
};
