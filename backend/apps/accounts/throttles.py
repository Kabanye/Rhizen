from rest_framework.throttling import UserRateThrottle


class CheckAvailabilityThrottle(UserRateThrottle):
    scope = "check_availability"


class ProfileUpdateThrottle(UserRateThrottle):
    scope = "profile_update"


class ChangePasswordThrottle(UserRateThrottle):
    scope = "change_password"


class DeleteAccountThrottle(UserRateThrottle):
    scope = "delete_account"