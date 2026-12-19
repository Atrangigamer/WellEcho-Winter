permit (
    principal == User::"coordinator",
    action == Action::"queue",
    resource
) when {
    context.repeated && context.beyondMargin && context.exposed > 0
};
