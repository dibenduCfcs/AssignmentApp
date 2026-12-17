package com.assignmentapp.p2p

import org.json.JSONObject

object SignalingProtocol {
  const val TYPE_JOIN = "join"
  const val TYPE_JOIN_ACK = "join_ack"
  const val TYPE_CALL_REQUEST = "call_request"
  const val TYPE_CALL_ACCEPTED = "call_accepted"
  const val TYPE_CALL_REJECTED = "call_rejected"
  const val TYPE_CALL_ENDED = "call_ended"
  const val TYPE_SDP_OFFER = "sdp_offer"
  const val TYPE_SDP_ANSWER = "sdp_answer"
  const val TYPE_ICE_CANDIDATE = "ice_candidate"
  const val TYPE_MEDIA_STATE = "media_state"
  const val TYPE_PING = "ping"
  const val TYPE_PONG = "pong"

  fun join(roomId: String, deviceName: String): JSONObject =
      JSONObject()
          .put("type", TYPE_JOIN)
          .put("roomId", roomId)
          .put("deviceName", deviceName)

  fun joinAck(accepted: Boolean, hostName: String, roomId: String, reason: String = ""): JSONObject =
      JSONObject()
          .put("type", TYPE_JOIN_ACK)
          .put("accepted", accepted)
          .put("hostName", hostName)
          .put("roomId", roomId)
          .put("reason", reason)

  fun callRequest(callerName: String, roomId: String): JSONObject =
      JSONObject()
          .put("type", TYPE_CALL_REQUEST)
          .put("callerName", callerName)
          .put("roomId", roomId)

  fun callAccepted(hostName: String): JSONObject =
      JSONObject()
          .put("type", TYPE_CALL_ACCEPTED)
          .put("hostName", hostName)

  fun callRejected(reason: String): JSONObject =
      JSONObject()
          .put("type", TYPE_CALL_REJECTED)
          .put("reason", reason)

  fun callEnded(endedBy: String): JSONObject =
      JSONObject()
          .put("type", TYPE_CALL_ENDED)
          .put("endedBy", endedBy)

  fun sdpOffer(sdp: String): JSONObject =
      JSONObject()
          .put("type", TYPE_SDP_OFFER)
          .put("sdp", sdp)

  fun sdpAnswer(sdp: String): JSONObject =
      JSONObject()
          .put("type", TYPE_SDP_ANSWER)
          .put("sdp", sdp)

  fun iceCandidate(sdpMid: String?, sdpMLineIndex: Int, candidate: String): JSONObject =
      JSONObject()
          .put("type", TYPE_ICE_CANDIDATE)
          .put("sdpMid", sdpMid ?: "")
          .put("sdpMLineIndex", sdpMLineIndex)
          .put("candidate", candidate)

  fun mediaState(isMuted: Boolean, isCameraEnabled: Boolean): JSONObject =
      JSONObject()
          .put("type", TYPE_MEDIA_STATE)
          .put("isMuted", isMuted)
          .put("isCameraEnabled", isCameraEnabled)
}
