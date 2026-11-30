/**
 * How a sitting body meets a seat. One rule for everyone: whoever sits is put at the middle of the
 * seat, and says how high its cushion is.
 *
 * The models' sitting clip keeps the feet where the body stands: the hips end up 0.285 m behind that
 * point, the back 0.39 m behind it, and the underside of the body 0.46 m above the floor (measured on
 * both models). Left like that, a person put at the middle of a chair sits out through its back. So the
 * sitting model is brought forward until its back is just inside a chair's back (0.19 m behind the
 * middle), with its shins clear of the front of the seat.
 */
export const SIT_FORWARD = 0.2;
/** The underside of a sitting body above the floor, as the clip has it */
export const SIT_UNDER = 0.46;
/** Where the back of a sitter is, behind the middle of their seat */
export const SIT_BACK = 0.19;
/** Where the shins of a sitter are, in front of the middle of their seat */
export const SIT_SHIN = 0.2;

/** How far a sitting body is raised (or lowered, a very little) for a cushion this high */
export const sitLift = (cushion: number | undefined): number => Math.max(-0.04, (cushion ?? SIT_UNDER) - SIT_UNDER);

/**
 * Where a sitter goes along a seat, given its front edge and the face of its back (both measured
 * forward from the point asked about): the shins clear of the front, the back against the back.
 */
export const sitAlong = (back: number | null, front: number): number => Math.max(back === null ? -Infinity : back + SIT_BACK, front - SIT_SHIN - 0.02);
