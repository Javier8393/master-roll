def can_manage(user, campaign) -> bool:
    """The campaign's master (while still a master) or any admin.

    A master whose privilege is revoked loses control of their campaigns.
    """
    if not user.is_authenticated:
        return False
    return user.has_admin_access or (user.has_master_access and campaign.master_id == user.id)
